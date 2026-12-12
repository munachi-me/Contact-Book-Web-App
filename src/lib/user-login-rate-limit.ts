import "server-only";
import { createHmac } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { userLoginAttempts } from "@/db/schema";
import { getUserSessionSecret } from "@/lib/server-config";

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function digest(scope: string, value: string) {
  return createHmac("sha256", getUserSessionSecret()).update(`${scope}:${value}`).digest("hex");
}

export function userLoginRateKeys(email: string, request: Request) {
  const forwarded = request.headers.get("x-vercel-forwarded-for")
    ?? request.headers.get("x-forwarded-for")
    ?? request.headers.get("x-real-ip");
  const address = forwarded?.split(",")[0]?.trim() || "unknown";
  return [digest("email", email), digest("ip", address)];
}

export async function checkUserLoginRateLimit(keys: string[]) {
  const rows = await db.select().from(userLoginAttempts).where(inArray(userLoginAttempts.key, keys));
  const now = new Date();
  const blocked = rows.filter((row) => row.blockedUntil && row.blockedUntil > now);
  if (!blocked.length) return { blocked: false as const, retryAfter: 0 };
  const retryAfter = Math.max(...blocked.map((row) => Math.ceil((row.blockedUntil!.getTime() - now.getTime()) / 1000)));
  return { blocked: true as const, retryAfter: Math.max(1, retryAfter) };
}

export async function recordUserLoginFailure(keys: string[]) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MS).toISOString();
  const blockedUntil = new Date(now.getTime() + BLOCK_MS).toISOString();
  const nowIso = now.toISOString();
  await db.transaction(async (tx) => {
    for (const key of keys) {
      await tx.insert(userLoginAttempts).values({ key, attempts: 1, firstAttemptAt: now })
        .onConflictDoUpdate({
          target: userLoginAttempts.key,
          set: {
            attempts: sql`case when ${userLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then 1 else ${userLoginAttempts.attempts} + 1 end`,
            firstAttemptAt: sql`case when ${userLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then ${nowIso}::timestamptz else ${userLoginAttempts.firstAttemptAt} end`,
            blockedUntil: sql`case when ${userLoginAttempts.firstAttemptAt} >= ${cutoff}::timestamptz and ${userLoginAttempts.attempts} + 1 >= ${MAX_ATTEMPTS} then ${blockedUntil}::timestamptz else null end`,
          },
        });
    }
  });
}

export async function clearUserLoginFailures(keys: string[]) {
  await db.delete(userLoginAttempts).where(inArray(userLoginAttempts.key, keys));
}
