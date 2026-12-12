import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { normalizeMemberEmail } from "@/lib/user-identity-policy";
import { checkUserLoginRateLimit, clearUserLoginFailures, userLoginRateKeys, recordUserLoginFailure } from "@/lib/user-login-rate-limit";
import { createMemberSession, toSafeMember } from "@/lib/user-session";
import { isMemberAuthConfigured } from "@/lib/server-config";
import { userLoginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVALID_CREDENTIALS = "Invalid email or password.";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  if (!isMemberAuthConfigured()) return apiError("User sign-in is temporarily unavailable.", 503);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Sign-in request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Sign-in request must be valid JSON.", 400);
      throw error;
    }

    const input = userLoginSchema.parse(body);
    const email = normalizeMemberEmail(input.email);
    const rateKeys = userLoginRateKeys(email, request);
    const rate = await checkUserLoginRateLimit(rateKeys);
    if (rate.blocked) {
      return NextResponse.json(
        { error: "Too many unsuccessful sign-in attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
      );
    }

    const [user] = await db.select().from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`).limit(1);
    const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

    if (
      !user ||
      !user.passwordHash ||
      user.requiresCredentialSetup ||
      user.status !== "active" ||
      !passwordMatches
    ) {
      await recordUserLoginFailure(rateKeys);
      return apiError(INVALID_CREDENTIALS, 401);
    }

    await clearUserLoginFailures(rateKeys);
    const now = new Date();
    await db.update(users).set({ lastActiveAt: now, updatedAt: now }).where(eq(users.id, user.id));
    await createMemberSession(user.id, user.sessionVersion, request);
    return NextResponse.json({ user: toSafeMember({ ...user, lastActiveAt: now }) }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return toApiError(error);
  }
}
