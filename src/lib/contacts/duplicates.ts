import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { companies, contactEmails, contactPhones, contacts, duplicateIgnores } from "@/db/schema";
import { compareDuplicatePair, type DuplicateMatchReason } from "@/lib/contacts/dedupe";
import { displayName } from "@/lib/contacts/normalize";

export type DuplicateSuggestion = {
  pairKey: string;
  score: number;
  reasons: DuplicateMatchReason[];
  contactA: Awaited<ReturnType<typeof loadContactsWithDetails>>[number];
  contactB: Awaited<ReturnType<typeof loadContactsWithDetails>>[number];
};

export function duplicatePairKey(left: string, right: string) {
  return [left, right].sort().join(":");
}

async function loadContactsWithDetails(ownerId: string, limit = 1000) {
  const rows = await db.select().from(contacts).where(eq(contacts.ownerId, ownerId))
    .orderBy(asc(contacts.lastName), asc(contacts.firstName)).limit(limit);
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const [phones, emails, companyRows] = await Promise.all([
    db.select().from(contactPhones).where(inArray(contactPhones.contactId, ids)),
    db.select().from(contactEmails).where(inArray(contactEmails.contactId, ids)),
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, ownerId)),
  ]);
  const companyNames = new Map(companyRows.map((company) => [company.id, company.name]));
  return rows.map((contact) => ({
    ...contact,
    companyName: contact.companyId ? companyNames.get(contact.companyId) ?? null : null,
    phones: phones.filter((phone) => phone.contactId === contact.id),
    emails: emails.filter((email) => email.contactId === contact.id),
  }));
}

export async function findDuplicateSuggestions(ownerId: string, options: { nameThreshold?: number; minimumScore?: number } = {}) {
  const [rows, ignores] = await Promise.all([
    loadContactsWithDetails(ownerId),
    db.select({ contactAId: duplicateIgnores.contactAId, contactBId: duplicateIgnores.contactBId }).from(duplicateIgnores).where(eq(duplicateIgnores.ownerId, ownerId)),
  ]);
  const ignored = new Set(ignores.map((row) => duplicatePairKey(row.contactAId, row.contactBId)));
  const suggestions: DuplicateSuggestion[] = [];
  for (let leftIndex = 0; leftIndex < rows.length; leftIndex += 1) {
    const left = rows[leftIndex]!;
    for (let rightIndex = leftIndex + 1; rightIndex < rows.length; rightIndex += 1) {
      const right = rows[rightIndex]!;
      const pairKey = duplicatePairKey(left.id, right.id);
      if (ignored.has(pairKey)) continue;
      const result = compareDuplicatePair(
        { id: left.id, name: displayName(left), emails: left.emails.map((email) => email.value), phones: left.phones.map((phone) => phone.value), companyId: left.companyId, birthday: left.birthday },
        { id: right.id, name: displayName(right), emails: right.emails.map((email) => email.value), phones: right.phones.map((phone) => phone.value), companyId: right.companyId, birthday: right.birthday },
        options,
      );
      if (result) suggestions.push({ pairKey, score: result.score, reasons: result.reasons, contactA: left, contactB: right });
    }
  }
  return suggestions.sort((a, b) => b.score - a.score || a.contactA.firstName.localeCompare(b.contactA.firstName)).slice(0, 200);
}

export async function ignoreDuplicatePair(ownerId: string, contactAId: string, contactBId: string) {
  if (contactAId === contactBId) throw new Error("Choose two different contacts.");
  const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, ownerId), inArray(contacts.id, [contactAId, contactBId])));
  if (owned.length !== 2) throw new Error("Both contacts must belong to you.");
  const [first, second] = [contactAId, contactBId].sort();
  await db.insert(duplicateIgnores).values({ ownerId, contactAId: first!, contactBId: second! }).onConflictDoNothing();
}
