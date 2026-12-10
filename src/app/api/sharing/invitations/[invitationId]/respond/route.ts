import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, contactShares, contacts, groupShares, groups, shareInvitations } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const responseSchema = z.object({ action: z.enum(["accept", "decline"]) });

export async function POST(request: NextRequest, { params }: { params: Promise<{ invitationId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { invitationId } = await params;
    const { action } = responseSchema.parse(await request.json());
    const [invitation] = await db.select().from(shareInvitations).where(and(
      eq(shareInvitations.id, invitationId),
      eq(shareInvitations.status, "pending"),
      sql`lower(${shareInvitations.recipientEmail}) = ${access.member.email.toLowerCase()}`,
    )).limit(1);
    if (!invitation || (invitation.recipientId && invitation.recipientId !== access.member.id)) return apiError("Invitation not found.", 404);
    if (action === "decline") {
      const [updated] = await db.update(shareInvitations).set({ status: "declined", recipientId: access.member.id, updatedAt: new Date() })
        .where(and(eq(shareInvitations.id, invitationId), eq(shareInvitations.status, "pending"))).returning({ id: shareInvitations.id });
      if (!updated) return apiError("Invitation has already been handled.", 409);
      await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.invitation_declined", resourceType: "invitation", resourceId: invitationId });
      return NextResponse.json({ success: true });
    }

    await db.transaction(async (tx) => {
      if (invitation.resourceType === "contact") {
        const [resource] = await tx.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, invitation.resourceId), eq(contacts.ownerId, invitation.ownerId))).limit(1);
        if (!resource) throw new Error("Shared contact is no longer available");
        await tx.insert(contactShares).values({ contactId: invitation.resourceId, ownerId: invitation.ownerId, recipientId: access.member!.id, permission: invitation.permission })
          .onConflictDoUpdate({ target: [contactShares.contactId, contactShares.recipientId], set: { permission: invitation.permission } });
      } else {
        const [resource] = await tx.select({ id: groups.id }).from(groups).where(and(eq(groups.id, invitation.resourceId), eq(groups.ownerId, invitation.ownerId))).limit(1);
        if (!resource) throw new Error("Shared group is no longer available");
        await tx.insert(groupShares).values({ groupId: invitation.resourceId, ownerId: invitation.ownerId, recipientId: access.member!.id, permission: invitation.permission })
          .onConflictDoUpdate({ target: [groupShares.groupId, groupShares.recipientId], set: { permission: invitation.permission } });
      }
      const [updated] = await tx.update(shareInvitations).set({ status: "accepted", recipientId: access.member!.id, updatedAt: new Date() })
        .where(and(eq(shareInvitations.id, invitationId), eq(shareInvitations.status, "pending"))).returning({ id: shareInvitations.id });
      if (!updated) throw new Error("Invitation has already been handled");
      await tx.insert(activityLogs).values({ userId: access.member!.id, action: "sharing.invitation_accepted", resourceType: invitation.resourceType, resourceId: invitation.resourceId });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
