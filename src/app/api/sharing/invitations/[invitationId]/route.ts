import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, shareInvitations } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ invitationId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { invitationId } = await params;
    const [invitation] = await db.update(shareInvitations).set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(shareInvitations.id, invitationId), eq(shareInvitations.ownerId, access.user.id), eq(shareInvitations.status, "pending"))).returning({ id: shareInvitations.id, resourceType: shareInvitations.resourceType, resourceId: shareInvitations.resourceId });
    if (!invitation) return apiError("Invitation not found.", 404);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "sharing.invitation_cancelled", resourceType: "invitation", resourceId: invitation.id });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
