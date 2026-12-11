import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminAuditLogs, memberSessions, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { generateCredentialSetupToken } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, toApiError } from "@/lib/http";
import { getAppOrigin } from "@/lib/server-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);

  try {
    const { memberId } = await params;
    const [member] = await db.select({
      id: users.id,
      email: users.email,
      passwordHash: users.passwordHash,
    }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);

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
      }).where(eq(users.id, memberId)).returning({ id: users.id });
      if (!updated) throw new Error("Credential reset did not return a row.");
      await tx.delete(memberSessions).where(eq(memberSessions.userId, memberId));
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "member.credential_setup_issued",
        resourceType: "member",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: {
          email: member.email,
          wasConfigured: Boolean(member.passwordHash),
          setupExpiresAt: setup.expiresAt.toISOString(),
        },
      });
    });

    return NextResponse.json({
      setupUrl: setupUrl.toString(),
      setupExpiresAt: setup.expiresAt.toISOString(),
      message: "Share this one-time setup link through a secure channel. It expires in 24 hours and replaces the member's previous password.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

