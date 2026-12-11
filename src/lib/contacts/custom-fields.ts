import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { contactCustomFieldValues, customFieldDefinitions } from "@/db/schema";
import type { z } from "zod";
import type { customFieldInputSchema } from "@/lib/validation";

export type CustomFieldInput = z.infer<typeof customFieldInputSchema>;

export async function listCustomFields(ownerId: string) {
  return db.select().from(customFieldDefinitions).where(eq(customFieldDefinitions.ownerId, ownerId)).orderBy(asc(customFieldDefinitions.displayOrder), asc(customFieldDefinitions.label));
}

export async function createCustomField(ownerId: string, input: CustomFieldInput) {
  const [field] = await db.insert(customFieldDefinitions).values({ ownerId, ...input }).returning();
  return field!;
}

export async function updateCustomField(ownerId: string, fieldId: string, input: Partial<CustomFieldInput>) {
  const [field] = await db.update(customFieldDefinitions).set({ ...input, updatedAt: new Date() })
    .where(and(eq(customFieldDefinitions.id, fieldId), eq(customFieldDefinitions.ownerId, ownerId))).returning();
  return field ?? null;
}

export async function deleteCustomField(ownerId: string, fieldId: string) {
  const [deleted] = await db.delete(customFieldDefinitions).where(and(eq(customFieldDefinitions.id, fieldId), eq(customFieldDefinitions.ownerId, ownerId))).returning({ id: customFieldDefinitions.id });
  return deleted ?? null;
}

function validateValue(type: string, value: string | null, options: string[]) {
  if (value === null || value === "") return null;
  if (value.length > 5000) throw new Error("Custom field values are limited to 5,000 characters.");
  if (type === "number" && !Number.isFinite(Number(value))) throw new Error("Enter a valid number.");
  if (type === "date") {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error("Enter a valid date.");
  }
  if (type === "url" && !/^https?:\/\//i.test(value)) throw new Error("Enter a valid URL starting with http:// or https://.");
  if (type === "checkbox" && !["true", "false"].includes(value)) throw new Error("Checkbox values must be true or false.");
  if (type === "dropdown" && !options.includes(value)) throw new Error("Choose one of the configured options.");
  return value;
}

export async function getContactCustomValues(contactId: string) {
  const rows = await db.select({ fieldId: contactCustomFieldValues.fieldId, value: contactCustomFieldValues.value })
    .from(contactCustomFieldValues).where(eq(contactCustomFieldValues.contactId, contactId));
  return Object.fromEntries(rows.map((row) => [row.fieldId, row.value ?? ""]));
}

type CustomFieldExecutor = Pick<typeof db, "select" | "insert" | "delete">;

export async function setContactCustomValues(contactId: string, ownerId: string, values: Record<string, string | null>, executor: CustomFieldExecutor = db) {
  const definitions = await executor.select().from(customFieldDefinitions).where(eq(customFieldDefinitions.ownerId, ownerId));
  const allowed = new Map(definitions.map((field) => [field.id, field]));
  const entries = Object.entries(values);
  for (const [fieldId, value] of entries) {
    const field = allowed.get(fieldId);
    if (!field) throw new Error("One of the selected custom fields is not available for this contact.");
    validateValue(field.fieldType, value, field.options);
  }
  const missingRequired = definitions.filter((field) => field.required && !String(values[field.id] ?? "").trim());
  if (missingRequired.length) throw new Error(`Required custom fields: ${missingRequired.map((field) => field.label).join(", ")}.`);
  await executor.delete(contactCustomFieldValues).where(eq(contactCustomFieldValues.contactId, contactId));
  if (entries.length) {
    await executor.insert(contactCustomFieldValues).values(entries.map(([fieldId, value]) => ({ contactId, fieldId, value: value || null, updatedAt: new Date() })));
  }
}

export async function getCustomValuesForContacts(contactIds: string[]) {
  if (!contactIds.length) return new Map<string, Record<string, string>>();
  const rows = await db.select({ contactId: contactCustomFieldValues.contactId, fieldId: contactCustomFieldValues.fieldId, value: contactCustomFieldValues.value })
    .from(contactCustomFieldValues).where(inArray(contactCustomFieldValues.contactId, contactIds));
  const map = new Map<string, Record<string, string>>();
  for (const row of rows) {
    const existing = map.get(row.contactId) ?? {};
    existing[row.fieldId] = row.value ?? "";
    map.set(row.contactId, existing);
  }
  return map;
}
