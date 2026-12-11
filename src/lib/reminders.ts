import "server-only";
import { and, asc, desc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contactReminders, contacts, notifications, users } from "@/db/schema";
import { getContactAccess } from "@/lib/contacts/repository";

export type ReminderInput = { contactId: string; title: string; description?: string | null; dueAt: Date; timezone?: string };
export type ReminderUpdate = { title?: string; description?: string | null; dueAt?: Date; timezone?: string; status?: "pending" | "completed" | "cancelled" };

function reminderContactAccess(memberId: string) {
  return or(
    eq(contacts.ownerId, memberId),
    sql`exists (select 1 from contact_shares cs where cs.contact_id = ${contacts.id} and cs.recipient_id = ${memberId} and (cs.expires_at is null or cs.expires_at > now()))`,
    sql`exists (select 1 from group_members gm inner join group_shares gs on gs.group_id = gm.group_id where gm.contact_id = ${contacts.id} and gs.recipient_id = ${memberId} and gs.owner_id = ${contacts.ownerId} and (gs.expires_at is null or gs.expires_at > now()))`,
  )!;
}

function localDateKey(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export async function listContactReminders(contactId: string, memberId: string) {
  const access = await getContactAccess(contactId, memberId);
  if (!access) return null;
  const rows = await db.select().from(contactReminders).where(and(eq(contactReminders.contactId, contactId), eq(contactReminders.ownerId, memberId))).orderBy(asc(contactReminders.status), asc(contactReminders.dueAt));
  return { permission: access.permission, reminders: rows };
}

export async function listReminderDashboard(memberId: string) {
  const [member] = await db.select({ timezone: users.timezone }).from(users).where(eq(users.id, memberId)).limit(1);
  const timezone = member?.timezone || "UTC";
  const now = new Date();
  const todayKey = localDateKey(now, timezone);
  const rows = await db.select({
    reminder: contactReminders,
    contactName: contacts.displayName,
    firstName: contacts.firstName,
    lastName: contacts.lastName,
  }).from(contactReminders)
    .innerJoin(contacts, eq(contacts.id, contactReminders.contactId))
    .where(and(eq(contactReminders.ownerId, memberId), reminderContactAccess(memberId)))
    .orderBy(asc(contactReminders.dueAt));
  const mapped = rows.map(({ reminder, contactName, firstName, lastName }) => ({
    ...reminder,
    contactName: contactName || [firstName, lastName].filter(Boolean).join(" "),
    localDate: localDateKey(reminder.dueAt, timezone),
  }));
  return {
    timezone,
    today: mapped.filter((item) => item.status === "pending" && item.localDate === todayKey),
    overdue: mapped.filter((item) => item.status === "pending" && item.dueAt < now && item.localDate !== todayKey),
    upcoming: mapped.filter((item) => item.status === "pending" && item.dueAt > now && item.localDate !== todayKey).slice(0, 12),
    completed: mapped.filter((item) => item.status === "completed").sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0)).slice(0, 6),
  };
}

export async function createReminder(memberId: string, input: ReminderInput) {
  const access = await getContactAccess(input.contactId, memberId);
  if (!access) throw new Error("Contact not found.");
  if (access.permission === "viewer") throw new Error("You only have view access to this contact.");
  const [reminder] = await db.insert(contactReminders).values({
    contactId: input.contactId,
    ownerId: memberId,
    title: input.title,
    description: input.description ?? null,
    dueAt: input.dueAt,
    timezone: input.timezone || "UTC",
  }).returning();
  return reminder!;
}

export async function updateReminder(memberId: string, reminderId: string, input: ReminderUpdate) {
  const [existing] = await db.select().from(contactReminders).where(and(eq(contactReminders.id, reminderId), eq(contactReminders.ownerId, memberId))).limit(1);
  if (!existing) throw new Error("Reminder not found.");
  const [updated] = await db.update(contactReminders).set({
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.dueAt !== undefined ? { dueAt: input.dueAt, notifiedAt: null } : {}),
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    ...(input.status !== undefined ? { status: input.status, completedAt: input.status === "completed" ? new Date() : null, ...(input.status === "pending" ? { notifiedAt: null } : {}) } : {}),
    updatedAt: new Date(),
  }).where(eq(contactReminders.id, reminderId)).returning();
  return updated!;
}

export async function deleteReminder(memberId: string, reminderId: string) {
  const [deleted] = await db.delete(contactReminders).where(and(eq(contactReminders.id, reminderId), eq(contactReminders.ownerId, memberId))).returning({ id: contactReminders.id });
  return deleted ?? null;
}

export async function syncReminderNotifications(memberId: string) {
  const due = await db.select({ reminder: contactReminders, contactName: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName })
    .from(contactReminders).innerJoin(contacts, eq(contacts.id, contactReminders.contactId))
    .where(and(eq(contactReminders.ownerId, memberId), reminderContactAccess(memberId), eq(contactReminders.status, "pending"), lte(contactReminders.dueAt, new Date()), isNull(contactReminders.notifiedAt)))
    .orderBy(asc(contactReminders.dueAt)).limit(50);
  if (!due.length) return 0;
  await db.insert(notifications).values(due.map(({ reminder, contactName, firstName, lastName }) => ({
    userId: memberId,
    type: "reminder" as const,
    title: reminder.title,
    body: `${contactName || [firstName, lastName].filter(Boolean).join(" ")} · ${reminder.description || "Follow-up reminder is due."}`.slice(0, 500),
    resourceId: reminder.contactId,
    reminderKey: `reminder:${reminder.id}:${reminder.dueAt.toISOString()}`,
  }))).onConflictDoNothing();
  await db.update(contactReminders).set({ notifiedAt: new Date() }).where(and(eq(contactReminders.ownerId, memberId), eq(contactReminders.status, "pending"), lte(contactReminders.dueAt, new Date()), isNull(contactReminders.notifiedAt)));
  return due.length;
}

export async function listMemberReminders(memberId: string, contactId?: string) {
  const rows = await db.select({ reminder: contactReminders, contactName: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName })
    .from(contactReminders).innerJoin(contacts, eq(contacts.id, contactReminders.contactId))
    .where(and(eq(contactReminders.ownerId, memberId), reminderContactAccess(memberId), contactId ? eq(contactReminders.contactId, contactId) : undefined))
    .orderBy(desc(contactReminders.createdAt)).limit(100);
  return rows.map(({ reminder, contactName, firstName, lastName }) => ({ ...reminder, contactName: contactName || [firstName, lastName].filter(Boolean).join(" ") }));
}

export { localDateKey };
