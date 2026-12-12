import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, userSessions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { createMemberSession, requireUserApi } from "@/lib/user-session";
import { userPasswordChangeSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", access.status);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Password request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Password request must be valid JSON.", 400);
      throw error;
    }

    const { currentPassword, newPassword } = userPasswordChangeSchema.parse(body);
    if (!access.user.passwordHash || !(await verifyPassword(currentPassword, access.user.passwordHash))) {
      return apiError("Current password is incorrect.", 400);
    }

    const passwordHash = await hashPassword(newPassword);
    const now = new Date();
    const user = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        passwordHash,
        requiresCredentialSetup: false,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: now,
      }).where(eq(users.id, access.user!.id)).returning();
      if (!updated) throw new Error("Password update did not return a row.");
      await tx.delete(userSessions).where(eq(userSessions.userId, updated.id));
      await tx.insert(activityLogs).values({
        userId: updated.id,
        action: "settings.password_updated",
        resourceType: "user",
        resourceId: updated.id,
      });
      return updated;
    });

    await createMemberSession(user.id, user.sessionVersion, request);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

