import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminAuditLogs, userSessions, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { generateCredentialSetupToken } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, toApiError } from "@/lib/http";
import { getAppOrigin } from "@/lib/server-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);

  try {
    const { userId } = await params;
    const [user] = await db.select({
      id: users.id,
      email: users.email,
      passwordHash: users.passwordHash,
    }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);

    const setup = generateCredentialSetupToken();
    let origin = request.nextUrl.origin;
    try {
      origin = getAppOrigin() ?? origin;
    } catch {
      // The request origin passed the same-origin check above.
    }
    const setupUrl = new URL("/setup-password", origin);
    setupUrl.searchParams.set("token", setup.token);
    const now = new Date();

    await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        passwordHash: null,
        requiresCredentialSetup: true,
        credentialSetupTokenHash: setup.tokenHash,
        credentialSetupExpiresAt: setup.expiresAt,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: now,
      }).where(eq(users.id, userId)).returning({ id: users.id });
      if (!updated) throw new Error("Credential reset did not return a row.");
      await tx.delete(userSessions).where(eq(userSessions.userId, userId));
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "user.credential_setup_issued",
        resourceType: "user",
        resourceId: userId,
        affectedUserId: userId,
        metadata: {
          email: user.email,
          wasConfigured: Boolean(user.passwordHash),
          setupExpiresAt: setup.expiresAt.toISOString(),
        },
      });
    });

    return NextResponse.json({
      setupUrl: setupUrl.toString(),
      setupExpiresAt: setup.expiresAt.toISOString(),
      message: "Share this one-time setup link through a secure channel. It expires in 24 hours and replaces the user's previous password.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

