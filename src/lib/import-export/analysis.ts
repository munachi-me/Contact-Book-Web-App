import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { companies, contactEmails, contactPhones, contacts } from "@/db/schema";
import { normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";
import type { ContactInput } from "@/lib/contacts/repository";

export async function validateImportCompanies(ownerId: string, rows: { row: number; data: ContactInput }[]) {
  const companyIds = [...new Set(rows.flatMap(({ data }) => data.companyId ? [data.companyId] : []))];
  if (!companyIds.length) return { validRows: rows, invalidRows: [] as { row: number; errors: string[] }[] };
  const ownedCompanies = await db.select({ id: companies.id }).from(companies).where(and(eq(companies.ownerId, ownerId), inArray(companies.id, companyIds)));
  const ownedIds = new Set(ownedCompanies.map((company) => company.id));
  const invalidRows = rows.filter(({ data }) => data.companyId && !ownedIds.has(data.companyId)).map(({ row }) => ({ row, errors: ["companyId: This company is not owned by the importing member."] }));
  const invalidIndexes = new Set(invalidRows.map(({ row }) => row));
  return { validRows: rows.filter(({ row }) => !invalidIndexes.has(row)), invalidRows };
}

export async function analyzeImportDuplicates(ownerId: string, rows: { row: number; data: ContactInput }[]) {
  const emailKeys = [...new Set(rows.flatMap(({ data }) => data.emails.map(({ value }) => normalizeEmail(value))))];
  const phoneKeys = [...new Set(rows.flatMap(({ data }) => data.phones.map(({ value }) => normalizePhone(value)).filter((value) => value.length > 3)))];
  const [existingEmails, existingPhones] = await Promise.all([
    emailKeys.length ? db.select({ normalized: contactEmails.normalized }).from(contactEmails).innerJoin(contacts, eq(contacts.id, contactEmails.contactId)).where(and(eq(contacts.ownerId, ownerId), inArray(contactEmails.normalized, emailKeys))) : Promise.resolve([]),
    phoneKeys.length ? db.select({ normalized: contactPhones.normalized }).from(contactPhones).innerJoin(contacts, eq(contacts.id, contactPhones.contactId)).where(and(eq(contacts.ownerId, ownerId), inArray(contactPhones.normalized, phoneKeys))) : Promise.resolve([]),
  ]);
  const emailSet = new Set(existingEmails.map((item) => item.normalized));
  const phoneSet = new Set(existingPhones.map((item) => item.normalized));
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const duplicates: { row: number; fields: string[] }[] = [];
  const duplicateRows = new Set<number>();
  for (const { row, data } of rows) {
    const fields: string[] = [];
    for (const email of data.emails) {
      const key = normalizeEmail(email.value);
      if (emailSet.has(key) || seenEmails.has(key)) fields.push(`email:${key}`);
      seenEmails.add(key);
    }
    for (const phone of data.phones) {
      const key = normalizePhone(phone.value);
      if (key.length > 3) {
        if (phoneSet.has(key) || seenPhones.has(key)) fields.push(`phone:${key}`);
        seenPhones.add(key);
      }
    }
    if (fields.length) {
      duplicates.push({ row, fields: [...new Set(fields)] });
      duplicateRows.add(row);
    }
  }
  return { duplicates, duplicateRows };
}
