import { NextResponse } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, memberSessions, userPreferences, users } from "@/db/schema";
import { hashCredentialSetupToken, hashPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { createMemberSession, toSafeMember } from "@/lib/member-session";
import { isMemberAuthConfigured } from "@/lib/server-config";
import { memberCredentialSetupSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVALID_SETUP = "This setup link is invalid or has expired. Ask an administrator for a new one.";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  if (!isMemberAuthConfigured()) return apiError("Credential setup is temporarily unavailable.", 503);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Setup request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Setup request must be valid JSON.", 400);
      throw error;
    }

    const input = memberCredentialSetupSchema.parse(body);
    const tokenHash = hashCredentialSetupToken(input.token);
    const now = new Date();
    const [candidate] = await db.select({ id: users.id }).from(users).where(and(
      eq(users.credentialSetupTokenHash, tokenHash),
      gt(users.credentialSetupExpiresAt, now),
      eq(users.requiresCredentialSetup, true),
    )).limit(1);
    if (!candidate) return apiError(INVALID_SETUP, 400);

    const passwordHash = await hashPassword(input.password);
    const member = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        passwordHash,
        requiresCredentialSetup: false,
        credentialSetupTokenHash: null,
        credentialSetupExpiresAt: null,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        lastActiveAt: now,
        updatedAt: now,
      }).where(and(
        eq(users.id, candidate.id),
        eq(users.credentialSetupTokenHash, tokenHash),
        eq(users.requiresCredentialSetup, true),
      )).returning();
      if (!updated) return null;
      await tx.delete(memberSessions).where(eq(memberSessions.userId, updated.id));
      await tx.insert(userPreferences).values({ userId: updated.id }).onConflictDoNothing();
      await tx.insert(activityLogs).values({
        userId: updated.id,
        action: "member.credential_setup",
        resourceType: "member",
        resourceId: updated.id,
      });
      return updated;
    });
    if (!member) return apiError(INVALID_SETUP, 400);

    await createMemberSession(member.id, member.sessionVersion, request);
    return NextResponse.json({ user: toSafeMember(member) }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return toApiError(error);
  }
}
