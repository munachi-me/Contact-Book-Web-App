import "server-only";
import { createHmac } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { memberLoginAttempts } from "@/db/schema";
import { getMemberSessionSecret } from "@/lib/server-config";

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function digest(scope: string, value: string) {
  return createHmac("sha256", getMemberSessionSecret()).update(`${scope}:${value}`).digest("hex");
}

export function memberLoginRateKeys(email: string, request: Request) {
  const forwarded = request.headers.get("x-vercel-forwarded-for")
    ?? request.headers.get("x-forwarded-for")
    ?? request.headers.get("x-real-ip");
  const address = forwarded?.split(",")[0]?.trim() || "unknown";
  return [digest("email", email), digest("ip", address)];
}

export async function checkMemberLoginRateLimit(keys: string[]) {
  const rows = await db.select().from(memberLoginAttempts).where(inArray(memberLoginAttempts.key, keys));
  const now = new Date();
  const blocked = rows.filter((row) => row.blockedUntil && row.blockedUntil > now);
  if (!blocked.length) return { blocked: false as const, retryAfter: 0 };
  const retryAfter = Math.max(...blocked.map((row) => Math.ceil((row.blockedUntil!.getTime() - now.getTime()) / 1000)));
  return { blocked: true as const, retryAfter: Math.max(1, retryAfter) };
}

export async function recordMemberLoginFailure(keys: string[]) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MS).toISOString();
  const blockedUntil = new Date(now.getTime() + BLOCK_MS).toISOString();
  const nowIso = now.toISOString();
  await db.transaction(async (tx) => {
    for (const key of keys) {
      await tx.insert(memberLoginAttempts).values({ key, attempts: 1, firstAttemptAt: now })
        .onConflictDoUpdate({
          target: memberLoginAttempts.key,
          set: {
            attempts: sql`case when ${memberLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then 1 else ${memberLoginAttempts.attempts} + 1 end`,
            firstAttemptAt: sql`case when ${memberLoginAttempts.firstAttemptAt} < ${cutoff}::timestamptz then ${nowIso}::timestamptz else ${memberLoginAttempts.firstAttemptAt} end`,
            blockedUntil: sql`case when ${memberLoginAttempts.firstAttemptAt} >= ${cutoff}::timestamptz and ${memberLoginAttempts.attempts} + 1 >= ${MAX_ATTEMPTS} then ${blockedUntil}::timestamptz else null end`,
          },
        });
    }
  });
}

export async function clearMemberLoginFailures(keys: string[]) {
  await db.delete(memberLoginAttempts).where(inArray(memberLoginAttempts.key, keys));
}
