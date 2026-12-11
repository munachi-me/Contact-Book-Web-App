import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, companies, contacts } from "@/db/schema";
import { getContactAccess, getContactDetails, findContactDuplicates, replaceContactCollections } from "@/lib/contacts/repository";
import { displayName, normalizeBirthday } from "@/lib/contacts/normalize";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { contactInputSchema } from "@/lib/validation";
import { contactImagePrefix, deleteImageObject } from "@/lib/storage/images";
import { setContactCustomValues } from "@/lib/contacts/custom-fields";

const updateContactSchema = contactInputSchema.extend({ allowDuplicates: z.boolean().optional() });

export async function GET(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const detail = await getContactDetails(contactId, access.member.id);
    return detail ? NextResponse.json({ contact: detail }) : apiError("Contact not found.", 404);
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission === "viewer") return apiError("You only have view access to this contact.", 403);
    const parsed = updateContactSchema.parse(await request.json());
    const { allowDuplicates = false, ...input } = parsed;
    if (input.companyId) {
      const [company] = await db.select({ id: companies.id }).from(companies)
        .where(and(eq(companies.id, input.companyId), eq(companies.ownerId, resource.contact.ownerId))).limit(1);
      if (!company) return apiError("Choose a company owned by the contact owner.", 422);
    }
    const birthday = normalizeBirthday(input.birthday, input.birthdayHasYear);
    const duplicateMatches = await findContactDuplicates(resource.contact.ownerId, input, contactId);
    if (duplicateMatches.length && !allowDuplicates) {
      return NextResponse.json({ error: "Possible duplicate contact found.", duplicates: duplicateMatches }, { status: 409 });
    }
    const [updated] = await db.transaction(async (tx) => {
      const [contact] = await tx.update(contacts).set({
        firstName: input.firstName,
        middleName: input.middleName,
        lastName: input.lastName,
        displayName: displayName(input),
        jobTitle: input.jobTitle,
        website: input.website,
        birthday: birthday.birthday,
        birthdayHasYear: birthday.birthdayHasYear,
        companyId: input.companyId ?? null,
        isFavorite: resource.permission === "owner" ? input.isFavorite : resource.contact.isFavorite,
        updatedAt: new Date(),
      }).where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId))).returning();
      if (!contact) throw new Error("Contact no longer exists");
      await replaceContactCollections(contact.id, input, tx);
      await setContactCustomValues(contact.id, resource.contact.ownerId, input.customFields, tx);
      return [contact];
    });
    await db.insert(activityLogs).values({
      userId: resource.contact.ownerId,
      action: "contact.updated",
      resourceType: "contact",
      resourceId: contactId,
      metadata: { editedBy: access.member.id === resource.contact.ownerId ? "owner" : "shared_editor" },
    });
    return NextResponse.json({ contact: updated, duplicateWarning: duplicateMatches.length > 0 });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const [deleted] = await db.delete(contacts).where(and(eq(contacts.id, contactId), eq(contacts.ownerId, access.member.id))).returning({ id: contacts.id, imageKey: contacts.imageKey });
    if (!deleted) return apiError("Contact not found or not owned by you.", 404);
    await deleteImageObject(deleted.imageKey, contactImagePrefix(contactId));
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.deleted", resourceType: "contact", resourceId: contactId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
