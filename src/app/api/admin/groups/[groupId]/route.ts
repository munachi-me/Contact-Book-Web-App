import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, groups, groupMembers } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { groupInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { groupId } = await params;
    const [existing] = await db.select({ ownerId: groups.ownerId }).from(groups).where(eq(groups.id, groupId)).limit(1);
    if (!existing) return apiError("Group not found.", 404);
    const input = groupInputSchema.parse(await request.json());
    const contactIds = [...new Set(input.contactIds)];
    if (contactIds.length) {
      const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, existing.ownerId), inArray(contacts.id, contactIds)));
      if (owned.length !== contactIds.length) return apiError("One or more contacts do not belong to the group owner.", 422);
    }
    const [group] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(groups).set({ name: input.name, description: input.description, color: input.color, icon: input.icon, updatedAt: new Date() }).where(eq(groups.id, groupId)).returning();
      await tx.delete(groupMembers).where(eq(groupMembers.groupId, groupId));
      if (contactIds.length) await tx.insert(groupMembers).values(contactIds.map((contactId) => ({ groupId, contactId })));
      return [updated];
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "group.updated", resourceType: "group", resourceId: groupId, affectedMemberId: existing.ownerId });
    return NextResponse.json({ group });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { groupId } = await params;
    const [group] = await db.delete(groups).where(eq(groups.id, groupId)).returning({ id: groups.id, ownerId: groups.ownerId });
    if (!group) return apiError("Group not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: "group.deleted", resourceType: "group", resourceId: groupId, affectedMemberId: group.ownerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
