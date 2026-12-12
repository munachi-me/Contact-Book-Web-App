import "server-only";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { contactTimelineEntries } from "@/db/schema";
import { getContactAccess } from "@/lib/contacts/repository";

export type TimelineInput = {
  kind: string;
  title: string;
  content?: string | null;
  occurredAt: Date;
  visibility: "private" | "shared";
};

export async function listContactTimeline(contactId: string, userId: string) {
  const access = await getContactAccess(contactId, userId);
  if (!access) return null;
  const visibility = access.permission === "owner"
    ? or(eq(contactTimelineEntries.visibility, "shared"), eq(contactTimelineEntries.ownerId, userId))!
    : eq(contactTimelineEntries.visibility, "shared");
  const entries = await db.select().from(contactTimelineEntries)
    .where(and(eq(contactTimelineEntries.contactId, contactId), visibility))
    .orderBy(desc(contactTimelineEntries.occurredAt), desc(contactTimelineEntries.createdAt))
    .limit(200);
  return { permission: access.permission, entries };
}

export async function addTimelineEntry(contactId: string, userId: string, input: TimelineInput) {
  const access = await getContactAccess(contactId, userId);
  if (!access) throw new Error("Contact not found.");
  if (access.permission === "viewer") throw new Error("You only have view access to this contact.");
  const [entry] = await db.insert(contactTimelineEntries).values({
    contactId,
    ownerId: userId,
    kind: input.kind,
    title: input.title,
    content: input.content ?? null,
    occurredAt: input.occurredAt,
    visibility: input.visibility,
  }).returning();
  return entry!;
}

export async function deleteTimelineEntry(entryId: string, contactId: string, userId: string) {
  const access = await getContactAccess(contactId, userId);
  if (!access) throw new Error("Contact not found.");
  const [entry] = await db.select().from(contactTimelineEntries).where(and(eq(contactTimelineEntries.id, entryId), eq(contactTimelineEntries.contactId, contactId))).limit(1);
  if (!entry) throw new Error("Timeline entry not found.");
  if (entry.ownerId !== userId && access.contact.ownerId !== userId) throw new Error("You cannot delete this timeline entry.");
  const [deleted] = await db.delete(contactTimelineEntries).where(eq(contactTimelineEntries.id, entryId)).returning({ id: contactTimelineEntries.id });
  return deleted ?? null;
}
