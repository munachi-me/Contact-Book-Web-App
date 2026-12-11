import { createHmac, timingSafeEqual } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db, assertDatabaseConfigured } from "@/db";
import { adminLoginAttempts } from "@/db/schema";
import { createAdminSession } from "@/lib/admin-session";
import { adminLoginSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { getAdminCredentials, getAppOrigin, isAdminAuthenticationConfigured } from "@/lib/server-config";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function secretEqual(supplied: string, expected: string, secret: string) {
  const suppliedDigest = createHmac("sha256", secret).update(supplied).digest();
  const expectedDigest = createHmac("sha256", secret).update(expected).digest();
  return timingSafeEqual(suppliedDigest, expectedDigest);
}

function rateKey(username: string, address: string, secret: string) {
  return createHmac("sha256", secret).update(`${username.toLowerCase()}|${address}`).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) {
      return apiError("Invalid request origin.", 403);
    }

    if (!isAdminAuthenticationConfigured()) {
      return apiError("Administrator authentication is disabled because its server configuration is incomplete.", 503);
    }
    const { username, password, sessionSecret } = getAdminCredentials();
    assertDatabaseConfigured();
    const parsed = adminLoginSchema.safeParse(await request.json());
    if (!parsed.success) return apiError("Enter your administrator username and password.", 422);

    const suppliedUsername = parsed.data.username.trim();
    const address = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
      ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ?? "unknown";
    const key = rateKey(suppliedUsername, address, sessionSecret);
    const now = new Date();
    const [existing] = await db.select().from(adminLoginAttempts).where(eq(adminLoginAttempts.key, key)).limit(1);
    if (existing?.blockedUntil && existing.blockedUntil > now) {
      const retrySeconds = Math.max(1, Math.ceil((existing.blockedUntil.getTime() - now.getTime()) / 1000));
      return NextResponse.json({ error: "Too many unsuccessful attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(retrySeconds) } });
    }

    // Always compare both fields, and compare fixed-length HMAC digests so a
    // mismatch does not reveal whether the username or password was correct.
    const usernameMatches = secretEqual(suppliedUsername.toLowerCase(), username.trim().toLowerCase(), sessionSecret);
    const passwordMatches = secretEqual(parsed.data.password, password, sessionSecret);
    if (!usernameMatches || !passwordMatches) {
      const cutoff = new Date(now.getTime() - WINDOW_MS).toISOString();
      const blockedUntil = new Date(now.getTime() + WINDOW_MS).toISOString();
      const nowIso = now.toISOString();
      await db.insert(adminLoginAttempts).values({ key, attempts: 1, firstAttemptAt: now })
        .onConflictDoUpdate({
          target: adminLoginAttempts.key,
          set: {
            attempts: sql`case when ${adminLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then 1 else ${adminLoginAttempts.attempts} + 1 end`,
            firstAttemptAt: sql`case when ${adminLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then ${nowIso}::timestamptz else ${adminLoginAttempts.firstAttemptAt} end`,
            blockedUntil: sql`case when ${adminLoginAttempts.firstAttemptAt} >= ${cutoff}::timestamptz and ${adminLoginAttempts.attempts} + 1 >= ${MAX_ATTEMPTS} then ${blockedUntil}::timestamptz else null end`,
          },
        });
      return apiError("Invalid administrator credentials.", 401);
    }

    await db.delete(adminLoginAttempts).where(eq(adminLoginAttempts.key, key));
    const expiresAt = await createAdminSession();
    return NextResponse.json({ success: true, expiresAt });
  } catch (error) {
    return toApiError(error);
  }
}
