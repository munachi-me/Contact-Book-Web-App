import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, memberSessions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { createMemberSession, requireMemberApi } from "@/lib/member-session";
import { memberPasswordChangeSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Password request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Password request must be valid JSON.", 400);
      throw error;
    }

    const { currentPassword, newPassword } = memberPasswordChangeSchema.parse(body);
    if (!access.member.passwordHash || !(await verifyPassword(currentPassword, access.member.passwordHash))) {
      return apiError("Current password is incorrect.", 400);
    }

    const passwordHash = await hashPassword(newPassword);
    const now = new Date();
    const member = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        passwordHash,
        requiresCredentialSetup: false,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: now,
      }).where(eq(users.id, access.member!.id)).returning();
      if (!updated) throw new Error("Password update did not return a row.");
      await tx.delete(memberSessions).where(eq(memberSessions.userId, updated.id));
      await tx.insert(activityLogs).values({
        userId: updated.id,
        action: "settings.password_updated",
        resourceType: "user",
        resourceId: updated.id,
      });
      return updated;
    });

    await createMemberSession(member.id, member.sessionVersion, request);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

