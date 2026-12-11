import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  companies,
  contactEmails,
  contactNotes,
  contactPhones,
  contacts,
  customFieldDefinitions,
  groupMembers,
  groups,
} from "@/db/schema";
import { getOwnedContactsByIds, replaceContactCollections } from "@/lib/contacts/repository";
import { getCustomValuesForContacts, listCustomFields, setContactCustomValues } from "@/lib/contacts/custom-fields";
import { normalizeBirthday, normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";

const nullableText = z.string().max(2000).nullable().optional().default(null);
const contactSchema = z.object({
  firstName: z.string().trim().min(1).max(120),
  middleName: nullableText,
  lastName: nullableText,
  displayName: nullableText,
  jobTitle: nullableText,
  website: z.string().url().max(2048).nullable().optional().default(null),
  birthday: nullableText,
  birthdayHasYear: z.boolean().optional().default(true),
  isFavorite: z.boolean().optional().default(false),
  company: nullableText,
  phones: z.array(z.object({ value: z.string().min(1).max(100), label: z.string().max(40).default("mobile") })).max(50).default([]),
  emails: z.array(z.object({ value: z.string().email().max(320), label: z.string().max(40).default("work") })).max(50).default([]),
  addresses: z.array(z.object({ label: z.string().max(40).default("home"), line1: nullableText, line2: nullableText, city: nullableText, region: nullableText, postalCode: nullableText, country: nullableText })).max(20).default([]),
  socialLinks: z.array(z.object({ platform: z.string().min(1).max(60), url: z.string().url().max(500) })).max(20).default([]),
  labels: z.array(z.string().min(1).max(50)).max(20).default([]),
  groups: z.array(z.string().min(1).max(80)).max(50).default([]),
  notes: z.array(z.object({ content: z.string().min(1).max(10000), visibility: z.enum(["private", "shared"]).default("private") })).max(100).default([]),
  customFields: z.record(z.string().max(40), z.string().max(5000)).default({}),
});
const fieldDefinitionSchema = z.object({ key: z.string().min(1).max(40), label: z.string().min(1).max(80), fieldType: z.enum(["text", "number", "date", "dropdown", "checkbox", "url"]).default("text"), options: z.array(z.string().max(80)).max(50).default([]), required: z.boolean().default(false), displayOrder: z.number().int().min(0).max(1000).default(0) });
const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  companies: z.array(z.string().min(1).max(160)).max(2000).default([]),
  groups: z.array(z.string().min(1).max(80)).max(2000).default([]),
  customFields: z.array(fieldDefinitionSchema).max(100).default([]),
  contacts: z.array(contactSchema).max(20000),
});

export type BackupDocument = z.infer<typeof backupSchema>;
export type RestorePreview = { contacts: number; skipped: number; groups: number; companies: number; customFields: number; errors: string[] };

export async function exportBackup(ownerId: string) {
  const [rows, groupRows, companyRows, fields] = await Promise.all([
    getOwnedContactsByIds(ownerId),
    db.select({ name: groups.name }).from(groups).where(eq(groups.ownerId, ownerId)).orderBy(asc(groups.name)),
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, ownerId)).orderBy(asc(companies.name)),
    listCustomFields(ownerId),
  ]);
  const ids = rows.map((contact) => contact.id);
  const [membership, noteRows, customValues] = await Promise.all([
    ids.length ? db.select({ contactId: groupMembers.contactId, groupName: groups.name }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(inArray(groupMembers.contactId, ids)) : [],
    ids.length ? db.select().from(contactNotes).where(inArray(contactNotes.contactId, ids)).orderBy(asc(contactNotes.createdAt)) : [],
    getCustomValuesForContacts(ids),
  ]);
  const companyNameById = new Map(companyRows.map((row) => [row.id, row.name]));
  const contactsData = rows.map((contact) => {
    const contactCustomValues = customValues.get(contact.id) ?? {};
    return {
      firstName: contact.firstName,
      middleName: contact.middleName,
      lastName: contact.lastName,
      displayName: contact.displayName,
      jobTitle: contact.jobTitle,
      website: contact.website,
      birthday: contact.birthday,
      birthdayHasYear: contact.birthdayHasYear,
      isFavorite: contact.isFavorite,
      company: contact.companyId ? companyNameById.get(contact.companyId) ?? null : null,
      phones: contact.phones.map((phone) => ({ value: phone.value, label: phone.label })),
      emails: contact.emails.map((email) => ({ value: email.value, label: email.label })),
      addresses: contact.addresses.map(({ label, line1, line2, city, region, postalCode, country }) => ({ label, line1, line2, city, region, postalCode, country })),
      socialLinks: contact.socialLinks.map(({ platform, url }) => ({ platform, url })),
      labels: contact.labels,
      groups: membership.filter((row) => row.contactId === contact.id).map((row) => row.groupName),
      notes: noteRows.filter((row) => row.contactId === contact.id).map((row) => ({ content: row.content, visibility: row.visibility })),
      customFields: Object.fromEntries(fields.flatMap((field) => contactCustomValues[field.id] ? [[field.key, contactCustomValues[field.id]]] : [])),
    };
  });
  const document: BackupDocument = {
    version: 1,
    exportedAt: new Date().toISOString(),
    companies: companyRows.map((row) => row.name),
    groups: groupRows.map((row) => row.name),
    customFields: fields.map(({ key, label, fieldType, options, required, displayOrder }) => ({ key, label, fieldType, options, required, displayOrder })),
    contacts: contactsData,
  };
  return document;
}

async function existingContactKeys(executor: typeof db, ownerId: string) {
  const rows = await executor.select({ id: contacts.id }).from(contacts).where(eq(contacts.ownerId, ownerId));
  const ids = rows.map((row) => row.id);
  const [phones, emails] = await Promise.all([
    ids.length ? executor.select({ contactId: contactPhones.contactId, normalized: contactPhones.normalized }).from(contactPhones).where(inArray(contactPhones.contactId, ids)) : [],
    ids.length ? executor.select({ contactId: contactEmails.contactId, normalized: contactEmails.normalized }).from(contactEmails).where(inArray(contactEmails.contactId, ids)) : [],
  ]);
  return {
    emails: new Set(emails.map((row) => row.normalized)),
    phones: new Set(phones.map((row) => row.normalized)),
  };
}

export async function previewRestore(ownerId: string, input: unknown): Promise<RestorePreview> {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) return { contacts: 0, skipped: 0, groups: 0, companies: 0, customFields: 0, errors: parsed.error.issues.slice(0, 8).map((issue) => `${issue.path.join(".")}: ${issue.message}`) };
  const document = parsed.data;
  const existing = await existingContactKeys(db, ownerId);
  const existingGroups = new Set((await db.select({ name: groups.name }).from(groups).where(eq(groups.ownerId, ownerId))).map((row) => row.name.toLowerCase()));
  const existingCompanies = new Set((await db.select({ name: companies.name }).from(companies).where(eq(companies.ownerId, ownerId))).map((row) => row.name.toLowerCase()));
  const existingFields = new Set((await listCustomFields(ownerId)).map((field) => field.key));
  let skipped = 0;
  for (const contact of document.contacts) {
    const contactEmails = contact.emails.map((email) => normalizeEmail(email.value));
    const contactPhones = contact.phones.map((phone) => normalizePhone(phone.value));
    if (contactEmails.some((email) => existing.emails.has(email)) || contactPhones.some((phone) => existing.phones.has(phone))) skipped += 1;
    for (const email of contactEmails) existing.emails.add(email);
    for (const phone of contactPhones) existing.phones.add(phone);
  }
  return {
    contacts: document.contacts.length - skipped,
    skipped,
    groups: document.groups.filter((name) => !existingGroups.has(name.toLowerCase())).length,
    companies: document.companies.filter((name) => !existingCompanies.has(name.toLowerCase())).length,
    customFields: document.customFields.filter((field) => !existingFields.has(field.key)).length,
    errors: [],
  };
}

export async function restoreBackup(ownerId: string, input: unknown, dryRun = false) {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Backup file is invalid. ${parsed.error.issues.slice(0, 3).map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(" ")}`);
  const document = parsed.data;
  if (dryRun) return { preview: await previewRestore(ownerId, input), restored: { contacts: 0, groups: 0, companies: 0, customFields: 0 }, skipped: 0 };
  return db.transaction(async (tx) => {
    const plan = await lockMemberPlan(tx, ownerId);
    const existing = await existingContactKeys(tx as unknown as typeof db, ownerId);
    const existingGroupRows = await tx.select({ name: groups.name }).from(groups).where(eq(groups.ownerId, ownerId));
    const existingCompanyRows = await tx.select({ name: companies.name }).from(companies).where(eq(companies.ownerId, ownerId));
    const existingFields = await listCustomFields(ownerId);
    const groupMap = new Map(existingGroupRows.map((row) => [row.name.toLowerCase(), row.name]));
    const companyMap = new Map(existingCompanyRows.map((row) => [row.name.toLowerCase(), row.name]));
    const fieldMap = new Map(existingFields.map((field) => [field.key, field]));
    const contactsToCreate: typeof document.contacts = [];
    let skipped = 0;
    for (const contact of document.contacts) {
      const contactEmails = contact.emails.map((email) => normalizeEmail(email.value));
      const contactPhones = contact.phones.map((phone) => normalizePhone(phone.value));
      if (contactEmails.some((email) => existing.emails.has(email)) || contactPhones.some((phone) => existing.phones.has(phone))) {
        skipped += 1;
        continue;
      }
      contactsToCreate.push(contact);
      for (const email of contactEmails) existing.emails.add(email);
      for (const phone of contactPhones) existing.phones.add(phone);
    }
    const newGroupNames = document.groups.filter((name) => !groupMap.has(name.toLowerCase()));
    const newCompanyNames = document.companies.filter((name) => !companyMap.has(name.toLowerCase()));
    const newFields = document.customFields.filter((field) => !fieldMap.has(field.key));
    if (contactsToCreate.length) await assertQuotaForPlan(tx, ownerId, plan, "contacts", contactsToCreate.length);
    if (newGroupNames.length) await assertQuotaForPlan(tx, ownerId, plan, "groups", newGroupNames.length);
    if (newCompanyNames.length) await assertQuotaForPlan(tx, ownerId, plan, "companies", newCompanyNames.length);
    for (const name of newGroupNames) {
      const [created] = await tx.insert(groups).values({ ownerId, name, color: "#4F6BED" }).returning({ id: groups.id });
      groupMap.set(name.toLowerCase(), name);
      groupMap.set(`id:${name.toLowerCase()}`, created!.id);
    }
    for (const row of existingGroupRows) {
      const [found] = await tx.select({ id: groups.id }).from(groups).where(and(eq(groups.ownerId, ownerId), eq(groups.name, row.name))).limit(1);
      if (found) groupMap.set(`id:${row.name.toLowerCase()}`, found.id);
    }
    for (const name of newCompanyNames) {
      const [created] = await tx.insert(companies).values({ ownerId, name }).returning({ id: companies.id });
      companyMap.set(`id:${name.toLowerCase()}`, created!.id);
    }
    for (const row of existingCompanyRows) {
      const [found] = await tx.select({ id: companies.id }).from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.name, row.name))).limit(1);
      if (found) companyMap.set(`id:${row.name.toLowerCase()}`, found.id);
    }
    for (const field of newFields) {
      const [created] = await tx.insert(customFieldDefinitions).values({ ownerId, key: field.key, label: field.label, fieldType: field.fieldType, options: field.options, required: field.required, displayOrder: field.displayOrder }).returning();
      fieldMap.set(field.key, created!);
    }
    let restoredContacts = 0;
    for (const contact of contactsToCreate) {
      const birthday = normalizeBirthday(contact.birthday, contact.birthdayHasYear);
      const companyId = contact.company ? companyMap.get(`id:${contact.company.toLowerCase()}`) ?? null : null;
      const [created] = await tx.insert(contacts).values({
        ownerId,
        firstName: contact.firstName,
        middleName: contact.middleName,
        lastName: contact.lastName,
        displayName: contact.displayName,
        jobTitle: contact.jobTitle,
        website: contact.website,
        birthday: birthday.birthday,
        birthdayHasYear: birthday.birthdayHasYear,
        isFavorite: contact.isFavorite,
        companyId,
      }).returning({ id: contacts.id });
      const contactId = created!.id;
      await replaceContactCollections(contactId, {
        firstName: contact.firstName, middleName: contact.middleName, lastName: contact.lastName, displayName: contact.displayName,
        jobTitle: contact.jobTitle, website: contact.website, birthday: birthday.birthday, birthdayHasYear: birthday.birthdayHasYear,
        companyId, isFavorite: contact.isFavorite, phones: contact.phones, emails: contact.emails, addresses: contact.addresses,
        socialLinks: contact.socialLinks, labels: contact.labels, customFields: {},
      }, tx);
      for (const note of contact.notes) await tx.insert(contactNotes).values({ contactId, ownerId, content: note.content, visibility: note.visibility });
      for (const groupName of contact.groups) {
        const groupId = groupMap.get(`id:${groupName.toLowerCase()}`);
        if (groupId) await tx.insert(groupMembers).values({ groupId, contactId }).onConflictDoNothing();
      }
      const values: Record<string, string> = {};
      for (const [key, value] of Object.entries(contact.customFields)) {
        const field = fieldMap.get(key);
        if (field) values[field.id] = value;
      }
      await setContactCustomValues(contactId, ownerId, values, tx);
      restoredContacts += 1;
    }
    return { preview: { contacts: restoredContacts, skipped, groups: newGroupNames.length, companies: newCompanyNames.length, customFields: newFields.length, errors: [] }, restored: { contacts: restoredContacts, groups: newGroupNames.length, companies: newCompanyNames.length, customFields: newFields.length }, skipped };
  });
}
