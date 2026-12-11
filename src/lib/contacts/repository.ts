import "server-only";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contactAddresses, contactEmails, contactLabels, contactNotes, contactPhones, contactShares, contactSocialLinks, contacts, groupMembers, groupShares } from "@/db/schema";
import { normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";
import type { z } from "zod";
import type { contactInputSchema } from "@/lib/validation";

export type ContactInput = z.infer<typeof contactInputSchema>;

export async function findContactDuplicates(ownerId: string, input: Pick<ContactInput, "emails" | "phones">, excludeId?: string) {
  const emails = input.emails.map(({ value }) => normalizeEmail(value)).filter(Boolean);
  const phones = input.phones.map(({ value }) => normalizePhone(value)).filter((value) => value.length > 3);
  if (!emails.length && !phones.length) return [];
  const matches = await db.selectDistinct({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName })
    .from(contacts)
    .leftJoin(contactEmails, eq(contactEmails.contactId, contacts.id))
    .leftJoin(contactPhones, eq(contactPhones.contactId, contacts.id))
    .where(and(
      eq(contacts.ownerId, ownerId),
      excludeId ? sql`${contacts.id} <> ${excludeId}::uuid` : undefined,
      or(
        emails.length ? inArray(contactEmails.normalized, emails) : undefined,
        phones.length ? inArray(contactPhones.normalized, phones) : undefined,
      ),
    ))
    .limit(10);
  return matches;
}

export async function listContacts(input: {
  ownerId: string;
  search?: string;
  favorite?: boolean;
  groupId?: string;
  companyId?: string;
  sort?: "name" | "recent" | "added" | "favorites";
  label?: string;
  birthdayMonth?: number;
  missing?: "email" | "phone" | "company" | "any";
  hasReminder?: boolean;
  updatedWithin?: 7 | 30 | 90;
  page?: number;
  pageSize?: number;
}) {
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? 25;
  const search = input.search?.trim();
  const conditions = [eq(contacts.ownerId, input.ownerId)];
  if (typeof input.favorite === "boolean") conditions.push(eq(contacts.isFavorite, input.favorite));
  if (input.groupId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.groupId)) {
    conditions.push(sql`${contacts.id} in (select gm.contact_id from group_members gm inner join groups g on g.id = gm.group_id where g.id = ${input.groupId}::uuid and g.owner_id = ${input.ownerId})`);
  } else if (input.groupId) {
    conditions.push(eq(contacts.id, "00000000-0000-4000-8000-000000000000"));
  }
  if (input.companyId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.companyId)) {
    conditions.push(eq(contacts.companyId, input.companyId));
  } else if (input.companyId) {
    conditions.push(eq(contacts.id, "00000000-0000-4000-8000-000000000000"));
  }
  if (input.label) conditions.push(sql`${contacts.id} in (select contact_id from contact_labels where label = ${input.label})`);
  if (input.birthdayMonth && input.birthdayMonth >= 1 && input.birthdayMonth <= 12) {
    conditions.push(sql`extract(month from ${contacts.birthday}) = ${input.birthdayMonth}`);
  }
  if (input.missing === "email") conditions.push(sql`not exists (select 1 from contact_emails where contact_emails.contact_id = ${contacts.id})`);
  if (input.missing === "phone") conditions.push(sql`not exists (select 1 from contact_phones where contact_phones.contact_id = ${contacts.id})`);
  if (input.missing === "company") conditions.push(sql`${contacts.companyId} is null`);
  if (input.missing === "any") conditions.push(sql`(${contacts.companyId} is null or not exists (select 1 from contact_emails where contact_emails.contact_id = ${contacts.id}) or not exists (select 1 from contact_phones where contact_phones.contact_id = ${contacts.id}))`);
  if (typeof input.hasReminder === "boolean") {
    conditions.push(input.hasReminder
      ? sql`exists (select 1 from contact_reminders where contact_reminders.contact_id = ${contacts.id} and contact_reminders.owner_id = ${input.ownerId} and contact_reminders.status = 'pending')`
      : sql`not exists (select 1 from contact_reminders where contact_reminders.contact_id = ${contacts.id} and contact_reminders.owner_id = ${input.ownerId} and contact_reminders.status = 'pending')`);
  }
  if (input.updatedWithin) conditions.push(sql`${contacts.updatedAt} >= now() - (${input.updatedWithin} || ' days')::interval`);
  if (search) {
    const pattern = `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
    conditions.push(or(
      ilike(contacts.firstName, pattern),
      ilike(contacts.middleName, pattern),
      ilike(contacts.lastName, pattern),
      ilike(contacts.displayName, pattern),
      sql`${contacts.id} in (select contact_id from contact_phones where normalized ilike ${pattern})`,
      sql`${contacts.id} in (select contact_id from contact_emails where normalized ilike ${pattern})`,
      sql`${contacts.id} in (select id from companies where owner_id = ${input.ownerId} and name ilike ${pattern})`,
      sql`${contacts.id} in (select contact_id from contact_labels where label ilike ${pattern})`,
      sql`${contacts.id} in (select gm.contact_id from group_members gm inner join groups g on g.id = gm.group_id where g.owner_id = ${input.ownerId} and g.name ilike ${pattern})`,
      sql`${contacts.id} in (select contact_id from contact_notes where owner_id = ${input.ownerId} and content ilike ${pattern})`,
      sql`${contacts.id} in (select v.contact_id from contact_custom_field_values v inner join custom_field_definitions f on f.id = v.field_id where f.owner_id = ${input.ownerId} and v.value ilike ${pattern})`,
    )!);
  }
  const where = and(...conditions);
  const [totalResult] = await db.select({ value: count() }).from(contacts).where(where);
  const orderBy = input.sort === "recent"
    ? [desc(contacts.updatedAt), asc(contacts.lastName), asc(contacts.firstName)]
    : input.sort === "added"
      ? [desc(contacts.createdAt), asc(contacts.lastName), asc(contacts.firstName)]
    : input.sort === "favorites"
      ? [desc(contacts.isFavorite), asc(contacts.lastName), asc(contacts.firstName)]
      : [asc(contacts.lastName), asc(contacts.firstName), asc(contacts.createdAt)];
  const rows = await db.select().from(contacts).where(where)
    .orderBy(...orderBy)
    .limit(pageSize).offset((page - 1) * pageSize);
  return { contacts: await addContactDetails(rows.map((row) => row.id), rows), total: Number(totalResult?.value ?? 0), page, pageSize };
}

async function addContactDetails<T extends { id: string }>(ids: string[], rows: T[]) {
  if (!ids.length) return rows.map((row) => ({ ...row, phones: [], emails: [], addresses: [], socialLinks: [], labels: [] }));
  const [phones, emails, addresses, socialLinks, labels] = await Promise.all([
    db.select().from(contactPhones).where(inArray(contactPhones.contactId, ids)),
    db.select().from(contactEmails).where(inArray(contactEmails.contactId, ids)),
    db.select().from(contactAddresses).where(inArray(contactAddresses.contactId, ids)),
    db.select().from(contactSocialLinks).where(inArray(contactSocialLinks.contactId, ids)),
    db.select().from(contactLabels).where(inArray(contactLabels.contactId, ids)),
  ]);
  return rows.map((row) => ({
    ...row,
    phones: phones.filter((entry) => entry.contactId === row.id),
    emails: emails.filter((entry) => entry.contactId === row.id),
    addresses: addresses.filter((entry) => entry.contactId === row.id),
    socialLinks: socialLinks.filter((entry) => entry.contactId === row.id),
    labels: labels.filter((entry) => entry.contactId === row.id).map((entry) => entry.label),
  }));
}

export async function getOwnedContactsByIds(ownerId: string, ids?: string[]) {
  const rows = await db.select().from(contacts).where(and(
    eq(contacts.ownerId, ownerId),
    ids?.length ? inArray(contacts.id, ids) : undefined,
  )).orderBy(asc(contacts.lastName), asc(contacts.firstName));
  return addContactDetails(rows.map((row) => row.id), rows);
}

export async function getContactAccess(contactId: string, memberId: string) {
  const [owned] = await db.select().from(contacts).where(and(eq(contacts.id, contactId), eq(contacts.ownerId, memberId))).limit(1);
  if (owned) return { contact: owned, permission: "owner" as const };

  const [directShare] = await db.select({ contact: contacts, permission: contactShares.permission })
    .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId))
    .where(and(eq(contactShares.contactId, contactId), eq(contactShares.recipientId, memberId), eq(contacts.ownerId, contactShares.ownerId), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, new Date())))).limit(1);
  if (directShare) return { contact: directShare.contact, permission: directShare.permission };

  const [sharedGroup] = await db.select({ contact: contacts, permission: groupShares.permission })
    .from(groupMembers).innerJoin(groupShares, eq(groupShares.groupId, groupMembers.groupId))
    .innerJoin(contacts, eq(contacts.id, groupMembers.contactId))
    .where(and(eq(groupMembers.contactId, contactId), eq(groupShares.recipientId, memberId), eq(contacts.ownerId, groupShares.ownerId), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, new Date()))))
    .orderBy(sql`case when ${groupShares.permission} = 'editor' then 0 else 1 end`).limit(1);
  if (sharedGroup) return { contact: sharedGroup.contact, permission: sharedGroup.permission };
  return null;
}

export async function getContactDetails(contactId: string, memberId: string) {
  const access = await getContactAccess(contactId, memberId);
  if (!access) return null;
  const [detail] = await addContactDetails([contactId], [access.contact]);
  const noteWhere = access.permission === "owner"
    ? eq(contactNotes.contactId, contactId)
    : and(eq(contactNotes.contactId, contactId), eq(contactNotes.visibility, "shared"));
  const notes = await db.select({ id: contactNotes.id, content: contactNotes.content, visibility: contactNotes.visibility, createdAt: contactNotes.createdAt, updatedAt: contactNotes.updatedAt })
    .from(contactNotes).where(noteWhere).orderBy(asc(contactNotes.createdAt));
  return { ...detail, permission: access.permission, notes };
}

type ContactExecutor = Pick<typeof db, "delete" | "insert">;

export async function replaceContactCollections(contactId: string, data: ContactInput, executor: ContactExecutor = db) {
  await executor.delete(contactPhones).where(eq(contactPhones.contactId, contactId));
  await executor.delete(contactEmails).where(eq(contactEmails.contactId, contactId));
  await executor.delete(contactAddresses).where(eq(contactAddresses.contactId, contactId));
  await executor.delete(contactSocialLinks).where(eq(contactSocialLinks.contactId, contactId));
  await executor.delete(contactLabels).where(eq(contactLabels.contactId, contactId));
  if (data.phones.length) await executor.insert(contactPhones).values(data.phones.map((phone) => ({ contactId, ...phone, normalized: normalizePhone(phone.value) })));
  if (data.emails.length) await executor.insert(contactEmails).values(data.emails.map((email) => ({ contactId, ...email, normalized: normalizeEmail(email.value) })));
  if (data.addresses.length) await executor.insert(contactAddresses).values(data.addresses.map((address) => ({ contactId, ...address })));
  if (data.socialLinks.length) await executor.insert(contactSocialLinks).values(data.socialLinks.map((link) => ({ contactId, ...link })));
  if (data.labels.length) await executor.insert(contactLabels).values([...new Set(data.labels.map((label) => label.trim()).filter(Boolean))].map((label) => ({ contactId, label })));
}
