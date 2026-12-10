import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contactShares, contacts, groupMembers, groupShares, groups } from "@/db/schema";
import { getUnsharedGroupAdditions } from "@/lib/group-permissions";
import { requireMemberApi } from "@/lib/member-session";
import { groupInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { groupId } = await params;
    const [owned] = await db.select().from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, access.member.id))).limit(1);
    if (owned) {
      const rows = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, birthday: contacts.birthday, isFavorite: contacts.isFavorite })
        .from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId))
        .where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, access.member.id)));
      return NextResponse.json({ group: owned, contacts: rows, permission: "owner" });
    }
    const [shared] = await db.select({ group: groups, permission: groupShares.permission })
      .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId))
      .where(and(eq(groupShares.groupId, groupId), eq(groupShares.recipientId, access.member.id), eq(groups.ownerId, groupShares.ownerId))).limit(1);
    if (!shared) return apiError("Group not found.", 404);
    const rows = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, birthday: contacts.birthday, isFavorite: contacts.isFavorite })
      .from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId))
      .where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, shared.group.ownerId)));
    return NextResponse.json({ group: shared.group, contacts: rows, permission: shared.permission });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { groupId } = await params;
    const input = groupInputSchema.parse(await request.json());
    const [ownedGroup] = await db.select({ id: groups.id, ownerId: groups.ownerId }).from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, access.member.id))).limit(1);
    let ownerId = ownedGroup?.ownerId;
    let isSharedEditor = false;
    if (!ownerId) {
      const [editorShare] = await db.select({ ownerId: groupShares.ownerId }).from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId))
        .where(and(eq(groupShares.groupId, groupId), eq(groupShares.recipientId, access.member.id), eq(groupShares.permission, "editor"), eq(groups.ownerId, groupShares.ownerId))).limit(1);
      ownerId = editorShare?.ownerId;
      isSharedEditor = Boolean(editorShare);
    }
    if (!ownerId) return apiError("Group not found or you do not have edit access.", 404);
    const contactIds = [...new Set(input.contactIds)];
    if (contactIds.length) {
      const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, ownerId), inArray(contacts.id, contactIds)));
      if (owned.length !== contactIds.length) return apiError("One or more contacts are not owned by the group owner.", 422);
    }
    if (isSharedEditor && contactIds.length) {
      const currentMemberships = await db.select({ contactId: groupMembers.contactId }).from(groupMembers).where(eq(groupMembers.groupId, groupId));
      const currentContactIds = currentMemberships.map((membership) => membership.contactId);
      const newContactIds = contactIds.filter((contactId) => !currentContactIds.includes(contactId));
      if (newContactIds.length) {
        const directShares = await db.select({ contactId: contactShares.contactId }).from(contactShares)
          .where(and(eq(contactShares.ownerId, ownerId), eq(contactShares.recipientId, access.member.id), inArray(contactShares.contactId, newContactIds)));
        const unshared = getUnsharedGroupAdditions({
          requestedContactIds: contactIds,
          currentContactIds,
          directlySharedContactIds: directShares.map((share) => share.contactId),
        });
        if (unshared.length) return apiError("You can only add contacts that the group owner has also shared with you.", 403);
      }
    }
    const [group] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(groups).set({ name: input.name, description: input.description, color: input.color, icon: input.icon, updatedAt: new Date() })
        .where(and(eq(groups.id, groupId), eq(groups.ownerId, ownerId!))).returning();
      if (!updated) throw new Error("Group no longer exists");
      await tx.delete(groupMembers).where(eq(groupMembers.groupId, groupId));
      if (contactIds.length) await tx.insert(groupMembers).values(contactIds.map((contactId) => ({ groupId, contactId })));
      return [updated];
    });
    await db.insert(activityLogs).values({ userId: ownerId, action: "group.updated", resourceType: "group", resourceId: groupId, metadata: { editedBy: access.member.id === ownerId ? "owner" : "shared_editor" } });
    return NextResponse.json({ group });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { groupId } = await params;
    const [deleted] = await db.delete(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, access.member.id))).returning({ id: groups.id });
    if (!deleted) return apiError("Group not found or not owned by you.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "group.deleted", resourceType: "group", resourceId: groupId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
