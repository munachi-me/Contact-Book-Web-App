import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contactAddresses,
  contactCustomFieldValues,
  contactEmails,
  contactLabels,
  contactMergeEvents,
  contactNotes,
  contactPhones,
  contactReminders,
  contactShares,
  contactSocialLinks,
  contactTimelineEntries,
  contacts,
  groupMembers,
} from "@/db/schema";
import { displayName, normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";

type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

type Snapshot = {
  contact: Record<string, unknown>;
  phones: Record<string, unknown>[];
  emails: Record<string, unknown>[];
  addresses: Record<string, unknown>[];
  socialLinks: Record<string, unknown>[];
  labels: string[];
  notes: Record<string, unknown>[];
  groups: string[];
  shares: Record<string, unknown>[];
  reminders: Record<string, unknown>[];
  timeline: Record<string, unknown>[];
  customValues: Record<string, unknown>[];
};

function iso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

async function snapshotContact(executor: Executor, contactId: string): Promise<Snapshot> {
  const [contact] = await executor.select().from(contacts).where(eq(contacts.id, contactId)).for("update").limit(1);
  if (!contact) throw new Error("Contact not found.");
  const [phones, emails, addresses, socialLinks, labels, notes, groups, shares, reminders, timeline, customValues] = await Promise.all([
    executor.select().from(contactPhones).where(eq(contactPhones.contactId, contactId)),
    executor.select().from(contactEmails).where(eq(contactEmails.contactId, contactId)),
    executor.select().from(contactAddresses).where(eq(contactAddresses.contactId, contactId)),
    executor.select().from(contactSocialLinks).where(eq(contactSocialLinks.contactId, contactId)),
    executor.select().from(contactLabels).where(eq(contactLabels.contactId, contactId)),
    executor.select().from(contactNotes).where(eq(contactNotes.contactId, contactId)),
    executor.select().from(groupMembers).where(eq(groupMembers.contactId, contactId)),
    executor.select().from(contactShares).where(eq(contactShares.contactId, contactId)),
    executor.select().from(contactReminders).where(eq(contactReminders.contactId, contactId)),
    executor.select().from(contactTimelineEntries).where(eq(contactTimelineEntries.contactId, contactId)),
    executor.select().from(contactCustomFieldValues).where(eq(contactCustomFieldValues.contactId, contactId)),
  ]);
  return {
    contact: { ...contact, createdAt: iso(contact.createdAt), updatedAt: iso(contact.updatedAt) },
    phones: phones.map((row) => ({ ...row })),
    emails: emails.map((row) => ({ ...row })),
    addresses: addresses.map((row) => ({ ...row })),
    socialLinks: socialLinks.map((row) => ({ ...row })),
    labels: labels.map((row) => row.label),
    notes: notes.map((row) => ({ ...row, createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt) })),
    groups: groups.map((row) => row.groupId),
    shares: shares.map((row) => ({ ...row, createdAt: iso(row.createdAt), expiresAt: iso(row.expiresAt) })),
    reminders: reminders.map((row) => ({ ...row, dueAt: iso(row.dueAt), completedAt: iso(row.completedAt), notifiedAt: iso(row.notifiedAt), createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt) })),
    timeline: timeline.map((row) => ({ ...row, occurredAt: iso(row.occurredAt), createdAt: iso(row.createdAt) })),
    customValues: customValues.map((row) => ({ ...row, updatedAt: iso(row.updatedAt) })),
  };
}

export type MergeSelections = Partial<Record<"firstName" | "middleName" | "lastName" | "displayName" | "jobTitle" | "website" | "birthday" | "companyId" | "isFavorite", "primary" | "secondary">>;

function mergeValue<T>(primary: T, secondary: T, choice: "primary" | "secondary" | undefined, empty: (value: T) => boolean) {
  if (choice === "secondary") return secondary;
  if (choice === "primary") return primary;
  return empty(primary) ? secondary : primary;
}

function permissionRank(value: "viewer" | "editor") {
  return value === "editor" ? 2 : 1;
}

export async function mergeContacts(ownerId: string, primaryId: string, secondaryId: string, selections: MergeSelections = {}) {
  if (primaryId === secondaryId) throw new Error("Choose two different contacts.");
  return db.transaction(async (tx) => {
    const [primary, secondary] = await Promise.all([
      tx.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, primaryId), eq(contacts.ownerId, ownerId))).for("update").limit(1),
      tx.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, secondaryId), eq(contacts.ownerId, ownerId))).for("update").limit(1),
    ]);
    if (!primary || !secondary) throw new Error("Both contacts must belong to you.");
    const [primarySnapshot, secondarySnapshot] = await Promise.all([snapshotContact(tx, primaryId), snapshotContact(tx, secondaryId)]);
    const a = primarySnapshot.contact as typeof contacts.$inferSelect;
    const b = secondarySnapshot.contact as typeof contacts.$inferSelect;
    const emptyText = (value: unknown) => value === null || value === undefined || value === "";
    const birthdayFromSecondary = selections.birthday === "secondary" || (!selections.birthday && emptyText(a.birthday) && !emptyText(b.birthday));
    const merged = {
      firstName: mergeValue(a.firstName, b.firstName, selections.firstName, emptyText),
      middleName: mergeValue(a.middleName, b.middleName, selections.middleName, emptyText),
      lastName: mergeValue(a.lastName, b.lastName, selections.lastName, emptyText),
      displayName: mergeValue(a.displayName, b.displayName, selections.displayName, emptyText),
      jobTitle: mergeValue(a.jobTitle, b.jobTitle, selections.jobTitle, emptyText),
      website: mergeValue(a.website, b.website, selections.website, emptyText),
      birthday: mergeValue(a.birthday, b.birthday, selections.birthday, emptyText),
      birthdayHasYear: birthdayFromSecondary ? b.birthdayHasYear : a.birthdayHasYear,
      companyId: mergeValue(a.companyId, b.companyId, selections.companyId, (value) => !value),
      isFavorite: a.isFavorite || b.isFavorite,
      imageKey: a.imageKey || b.imageKey,
      updatedAt: new Date(),
    };
    await tx.update(contacts).set({ ...merged, displayName: displayName(merged) }).where(eq(contacts.id, primaryId));

    const existingPhones = new Set(primarySnapshot.phones.map((row) => normalizePhone(String(row.value))));
    const newPhones = secondarySnapshot.phones.filter((row) => !existingPhones.has(normalizePhone(String(row.value)))).map((row) => ({ contactId: primaryId, value: String(row.value), normalized: String(row.normalized), label: String(row.label) }));
    if (newPhones.length) await tx.insert(contactPhones).values(newPhones);
    const existingEmails = new Set(primarySnapshot.emails.map((row) => normalizeEmail(String(row.value))));
    const newEmails = secondarySnapshot.emails.filter((row) => !existingEmails.has(normalizeEmail(String(row.value)))).map((row) => ({ contactId: primaryId, value: String(row.value), normalized: String(row.normalized), label: String(row.label) }));
    if (newEmails.length) await tx.insert(contactEmails).values(newEmails);
    const addressKey = (row: Record<string, unknown>) => [row.line1, row.line2, row.city, row.region, row.postalCode, row.country].join("|").toLowerCase();
    const existingAddresses = new Set(primarySnapshot.addresses.map(addressKey));
    const newAddresses = secondarySnapshot.addresses.filter((row) => !existingAddresses.has(addressKey(row))).map((row) => ({ contactId: primaryId, label: String(row.label), line1: row.line1 as string | null, line2: row.line2 as string | null, city: row.city as string | null, region: row.region as string | null, postalCode: row.postalCode as string | null, country: row.country as string | null }));
    if (newAddresses.length) await tx.insert(contactAddresses).values(newAddresses);
    const socialKey = (row: Record<string, unknown>) => `${row.platform}:${row.url}`.toLowerCase();
    const existingSocial = new Set(primarySnapshot.socialLinks.map(socialKey));
    const newSocial = secondarySnapshot.socialLinks.filter((row) => !existingSocial.has(socialKey(row))).map((row) => ({ contactId: primaryId, platform: String(row.platform), url: String(row.url) }));
    if (newSocial.length) await tx.insert(contactSocialLinks).values(newSocial);
    const labels = [...new Set([...primarySnapshot.labels, ...secondarySnapshot.labels])];
    if (labels.length) await tx.insert(contactLabels).values(labels.map((label) => ({ contactId: primaryId, label }))).onConflictDoNothing();
    if (secondarySnapshot.notes.length) await tx.update(contactNotes).set({ contactId: primaryId }).where(eq(contactNotes.contactId, secondaryId));
    if (secondarySnapshot.groups.length) await tx.insert(groupMembers).values(secondarySnapshot.groups.map((groupId) => ({ groupId, contactId: primaryId }))).onConflictDoNothing();
    if (secondarySnapshot.reminders.length) await tx.update(contactReminders).set({ contactId: primaryId }).where(eq(contactReminders.contactId, secondaryId));
    if (secondarySnapshot.timeline.length) await tx.update(contactTimelineEntries).set({ contactId: primaryId }).where(eq(contactTimelineEntries.contactId, secondaryId));
    for (const value of secondarySnapshot.customValues) {
      await tx.insert(contactCustomFieldValues).values({ contactId: primaryId, fieldId: String(value.fieldId), value: value.value as string | null, updatedAt: new Date() }).onConflictDoNothing();
    }
    for (const share of secondarySnapshot.shares) {
      const [existing] = await tx.select().from(contactShares).where(and(eq(contactShares.contactId, primaryId), eq(contactShares.recipientId, String(share.recipientId)))).limit(1);
      if (!existing) {
        await tx.insert(contactShares).values({ contactId: primaryId, ownerId, recipientId: String(share.recipientId), permission: share.permission as "viewer" | "editor", expiresAt: share.expiresAt ? new Date(String(share.expiresAt)) : null });
      } else if (permissionRank(share.permission as "viewer" | "editor") > permissionRank(existing.permission)) {
        await tx.update(contactShares).set({ permission: share.permission as "viewer" | "editor", expiresAt: share.expiresAt ? new Date(String(share.expiresAt)) : existing.expiresAt }).where(eq(contactShares.id, existing.id));
      }
    }
    const [event] = await tx.insert(contactMergeEvents).values({
      ownerId,
      primaryContactId: primaryId,
      secondaryContactId: secondaryId,
      snapshot: { primary: primarySnapshot, secondary: secondarySnapshot },
    }).returning();
    await tx.delete(contacts).where(eq(contacts.id, secondaryId));
    return event!;
  });
}

export async function undoMerge(ownerId: string, mergeId: string) {
  return db.transaction(async (tx) => {
    const [event] = await tx.select().from(contactMergeEvents).where(and(eq(contactMergeEvents.id, mergeId), eq(contactMergeEvents.ownerId, ownerId))).for("update").limit(1);
    if (!event) throw new Error("Merge event not found.");
    if (event.undoneAt) throw new Error("This merge has already been undone.");
    if (Date.now() - event.createdAt.getTime() > 7 * 24 * 60 * 60 * 1000) throw new Error("Merge undo is available for seven days.");
    const plan = await lockMemberPlan(tx, ownerId);
    await assertQuotaForPlan(tx, ownerId, plan, "contacts", 1);
    const snapshot = event.snapshot as unknown as { primary: Snapshot; secondary: Snapshot };
    await tx.delete(contacts).where(eq(contacts.id, event.primaryContactId));
    for (const item of [snapshot.primary, snapshot.secondary]) {
      const contact = item.contact as Record<string, unknown>;
      await tx.insert(contacts).values({
        id: String(contact.id), ownerId: String(contact.ownerId), firstName: String(contact.firstName), middleName: contact.middleName as string | null, lastName: contact.lastName as string | null,
        displayName: contact.displayName as string | null, companyId: contact.companyId as string | null, jobTitle: contact.jobTitle as string | null, website: contact.website as string | null,
        imageKey: contact.imageKey as string | null, birthday: contact.birthday as string | null, birthdayHasYear: Boolean(contact.birthdayHasYear), isFavorite: Boolean(contact.isFavorite),
        createdAt: new Date(String(contact.createdAt)), updatedAt: new Date(String(contact.updatedAt)),
      });
      if (item.phones.length) await tx.insert(contactPhones).values(item.phones.map((row) => ({ contactId: String(contact.id), value: String(row.value), normalized: String(row.normalized), label: String(row.label) })));
      if (item.emails.length) await tx.insert(contactEmails).values(item.emails.map((row) => ({ contactId: String(contact.id), value: String(row.value), normalized: String(row.normalized), label: String(row.label) })));
      if (item.addresses.length) await tx.insert(contactAddresses).values(item.addresses.map((row) => ({ contactId: String(contact.id), label: String(row.label), line1: row.line1 as string | null, line2: row.line2 as string | null, city: row.city as string | null, region: row.region as string | null, postalCode: row.postalCode as string | null, country: row.country as string | null })));
      if (item.socialLinks.length) await tx.insert(contactSocialLinks).values(item.socialLinks.map((row) => ({ contactId: String(contact.id), platform: String(row.platform), url: String(row.url) })));
      if (item.labels.length) await tx.insert(contactLabels).values(item.labels.map((label) => ({ contactId: String(contact.id), label })));
      if (item.notes.length) await tx.insert(contactNotes).values(item.notes.map((row) => ({ contactId: String(contact.id), ownerId: String(row.ownerId), content: String(row.content), visibility: row.visibility as "private" | "shared", createdAt: new Date(String(row.createdAt)), updatedAt: new Date(String(row.updatedAt)) })));
      if (item.groups.length) await tx.insert(groupMembers).values(item.groups.map((groupId) => ({ groupId, contactId: String(contact.id) })));
      if (item.shares.length) await tx.insert(contactShares).values(item.shares.map((row) => ({ contactId: String(contact.id), ownerId: String(row.ownerId), recipientId: String(row.recipientId), permission: row.permission as "viewer" | "editor", createdAt: new Date(String(row.createdAt)), expiresAt: row.expiresAt ? new Date(String(row.expiresAt)) : null }))).onConflictDoNothing();
      if (item.reminders.length) await tx.insert(contactReminders).values(item.reminders.map((row) => ({ contactId: String(contact.id), ownerId: String(row.ownerId), title: String(row.title), description: row.description as string | null, dueAt: new Date(String(row.dueAt)), timezone: String(row.timezone), status: row.status as "pending" | "completed" | "cancelled", completedAt: row.completedAt ? new Date(String(row.completedAt)) : null, notifiedAt: row.notifiedAt ? new Date(String(row.notifiedAt)) : null, createdAt: new Date(String(row.createdAt)), updatedAt: new Date(String(row.updatedAt)) })));
      if (item.timeline.length) await tx.insert(contactTimelineEntries).values(item.timeline.map((row) => ({ contactId: String(contact.id), ownerId: String(row.ownerId), kind: String(row.kind), title: String(row.title), content: row.content as string | null, occurredAt: new Date(String(row.occurredAt)), visibility: row.visibility as "private" | "shared", createdAt: new Date(String(row.createdAt)) })));
      if (item.customValues.length) await tx.insert(contactCustomFieldValues).values(item.customValues.map((row) => ({ contactId: String(contact.id), fieldId: String(row.fieldId), value: row.value as string | null, updatedAt: new Date(String(row.updatedAt)) })));
    }
    const [updated] = await tx.update(contactMergeEvents).set({ undoneAt: new Date() }).where(eq(contactMergeEvents.id, mergeId)).returning();
    return updated!;
  });
}

export async function findRecentMerges(ownerId: string) {
  return db.select({ id: contactMergeEvents.id, primaryContactId: contactMergeEvents.primaryContactId, secondaryContactId: contactMergeEvents.secondaryContactId, createdAt: contactMergeEvents.createdAt, undoneAt: contactMergeEvents.undoneAt })
    .from(contactMergeEvents).where(eq(contactMergeEvents.ownerId, ownerId)).orderBy(desc(contactMergeEvents.createdAt)).limit(20);
}
