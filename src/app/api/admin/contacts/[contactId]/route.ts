import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { displayName, normalizeBirthday } from "@/lib/contacts/normalize";
import { findContactDuplicates, getOwnedContactsByIds, replaceContactCollections } from "@/lib/contacts/repository";
import { apiError, toApiError } from "@/lib/http";
import { contactInputSchema } from "@/lib/validation";
import { contactImagePrefix, deleteImageObject } from "@/lib/storage/images";
import { setContactCustomValues } from "@/lib/contacts/custom-fields";

const schema = contactInputSchema.extend({ allowDuplicates: z.boolean().optional() });

export async function GET(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { contactId } = await params;
    const [owner] = await db.select({ ownerId: contacts.ownerId }).from(contacts).where(eq(contacts.id, contactId)).limit(1);
    if (!owner) return apiError("Contact not found.", 404);
    const [contact] = await getOwnedContactsByIds(owner.ownerId, [contactId]);
    await recordAdminAction({ adminUsername: access.admin.username, action: "contact.viewed", resourceType: "contact", resourceId: contactId, affectedMemberId: owner.ownerId });
    return NextResponse.json({ contact });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { contactId } = await params;
    const [existing] = await db.select().from(contacts).where(eq(contacts.id, contactId)).limit(1);
    if (!existing) return apiError("Contact not found.", 404);
    const parsed = schema.parse(await request.json());
    const { allowDuplicates = false, ...input } = parsed;
    if (input.companyId) {
      const [company] = await db.select({ id: companies.id }).from(companies).where(and(eq(companies.id, input.companyId), eq(companies.ownerId, existing.ownerId))).limit(1);
      if (!company) return apiError("Select a company owned by the contact owner.", 422);
    }
    const birthday = normalizeBirthday(input.birthday, input.birthdayHasYear);
    const duplicateMatches = await findContactDuplicates(existing.ownerId, input, contactId);
    if (duplicateMatches.length && !allowDuplicates) return NextResponse.json({ error: "Possible duplicate contact found.", duplicates: duplicateMatches }, { status: 409 });
    const [contact] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(contacts).set({
        firstName: input.firstName, middleName: input.middleName, lastName: input.lastName,
        displayName: displayName(input), jobTitle: input.jobTitle, website: input.website,
        birthday: birthday.birthday, birthdayHasYear: birthday.birthdayHasYear, companyId: input.companyId ?? null,
        isFavorite: input.isFavorite, updatedAt: new Date(),
      }).where(and(eq(contacts.id, contactId), eq(contacts.ownerId, existing.ownerId))).returning();
      if (!updated) throw new Error("Contact no longer exists");
      await replaceContactCollections(contactId, input, tx);
      await setContactCustomValues(contactId, existing.ownerId, input.customFields, tx);
      return [updated];
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "contact.updated", resourceType: "contact", resourceId: contactId, affectedMemberId: existing.ownerId });
    return NextResponse.json({ contact });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { contactId } = await params;
    const [deleted] = await db.delete(contacts).where(eq(contacts.id, contactId)).returning({ id: contacts.id, ownerId: contacts.ownerId, imageKey: contacts.imageKey });
    if (!deleted) return apiError("Contact not found.", 404);
    await deleteImageObject(deleted.imageKey, contactImagePrefix(contactId));
    await recordAdminAction({ adminUsername: access.admin.username, action: "contact.deleted", resourceType: "contact", resourceId: contactId, affectedMemberId: deleted.ownerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
