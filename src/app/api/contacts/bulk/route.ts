import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, contacts, groupMembers, groups } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { contactImagePrefix, deleteImageObjects } from "@/lib/storage/images";

const schema = z.object({
  action: z.enum(["delete", "favorite", "unfavorite", "add-to-group", "remove-from-group"]),
  ids: z.array(z.string().uuid()).min(1).max(100),
  groupId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = schema.parse(await request.json());
    const ids = [...new Set(input.ids)];
    const owned = await db.select({ id: contacts.id, imageKey: contacts.imageKey }).from(contacts)
      .where(and(eq(contacts.ownerId, access.member.id), inArray(contacts.id, ids)));
    if (owned.length !== ids.length) return apiError("One or more contacts are not owned by you.", 403);
    if (input.action === "delete") {
      await db.delete(contacts).where(and(eq(contacts.ownerId, access.member.id), inArray(contacts.id, ids)));
      await deleteImageObjects(owned.map((contact) => ({ key: contact.imageKey, expectedPrefix: contactImagePrefix(contact.id) })));
    } else if (input.action === "favorite" || input.action === "unfavorite") {
      await db.update(contacts).set({ isFavorite: input.action === "favorite", updatedAt: new Date() }).where(and(eq(contacts.ownerId, access.member.id), inArray(contacts.id, ids)));
    } else {
      if (!input.groupId) return apiError("Choose a group first.", 422);
      const [group] = await db.select({ id: groups.id }).from(groups).where(and(eq(groups.id, input.groupId), eq(groups.ownerId, access.member.id))).limit(1);
      if (!group) return apiError("Group not found.", 404);
      if (input.action === "add-to-group") await db.insert(groupMembers).values(ids.map((contactId) => ({ groupId: input.groupId!, contactId }))).onConflictDoNothing();
      else await db.delete(groupMembers).where(and(eq(groupMembers.groupId, input.groupId), inArray(groupMembers.contactId, ids)));
    }
    await db.insert(activityLogs).values({ userId: access.member.id, action: `contacts.bulk_${input.action}`, resourceType: "contact_bulk", metadata: { count: ids.length } });
    return NextResponse.json({ success: true, affected: ids.length });
  } catch (error) {
    return toApiError(error);
  }
}
