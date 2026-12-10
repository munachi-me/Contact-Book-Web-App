import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { shareInvitations } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { apiError, toApiError } from "@/lib/http";

const schema = z.object({ permission: z.enum(["viewer", "editor"]).optional(), cancel: z.boolean().optional() });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ invitationId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { invitationId } = await params;
    const input = schema.parse(await request.json());
    const [existing] = await db.select().from(shareInvitations).where(eq(shareInvitations.id, invitationId)).limit(1);
    if (!existing) return apiError("Invitation not found.", 404);
    const [invitation] = await db.update(shareInvitations).set({
      ...(input.permission ? { permission: input.permission } : {}),
      ...(input.cancel ? { status: "cancelled" as const } : {}),
      updatedAt: new Date(),
    }).where(and(eq(shareInvitations.id, invitationId), eq(shareInvitations.status, "pending"))).returning();
    if (!invitation) return apiError("Only pending invitations can be changed.", 409);
    await recordAdminAction({ adminUsername: access.admin.username, action: input.cancel ? "sharing.invitation_cancelled" : "sharing.invitation_permission_changed", resourceType: "invitation", resourceId: invitationId, affectedMemberId: existing.ownerId, metadata: { permission: input.permission } });
    return NextResponse.json({ invitation });
  } catch (error) {
    return toApiError(error);
  }
}
