import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { companies, contacts, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { displayName, normalizeBirthday } from "@/lib/contacts/normalize";
import { findContactDuplicates, listContacts, replaceContactCollections } from "@/lib/contacts/repository";
import { apiError, toApiError } from "@/lib/http";
import { contactInputSchema, paginationSchema } from "@/lib/validation";
import { assertUserQuota } from "@/lib/subscriptions/quota";
import { setContactCustomValues } from "@/lib/contacts/custom-fields";

const schema = contactInputSchema.extend({ allowDuplicates: z.boolean().optional() });

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    return NextResponse.json(await listContacts({ ownerId: userId, search: query.get("q") ?? undefined, page, pageSize }));
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const parsed = schema.parse(await request.json());
    const { allowDuplicates = false, ...input } = parsed;
    if (input.companyId) {
      const [company] = await db.select({ id: companies.id }).from(companies).where(and(eq(companies.id, input.companyId), eq(companies.ownerId, userId))).limit(1);
      if (!company) return apiError("Select a company owned by this user.", 422);
    }
    const birthday = normalizeBirthday(input.birthday, input.birthdayHasYear);
    const duplicateMatches = await findContactDuplicates(userId, input);
    if (duplicateMatches.length && !allowDuplicates) return NextResponse.json({ error: "Possible duplicate contact found.", duplicates: duplicateMatches }, { status: 409 });
    const [contact] = await db.transaction(async (tx) => {
      await assertUserQuota(tx, userId, "contacts", 1);
      const [created] = await tx.insert(contacts).values({
        ownerId: userId,
        firstName: input.firstName,
        middleName: input.middleName,
        lastName: input.lastName,
        displayName: displayName(input),
        jobTitle: input.jobTitle,
        website: input.website,
        birthday: birthday.birthday,
        birthdayHasYear: birthday.birthdayHasYear,
        companyId: input.companyId ?? null,
        isFavorite: input.isFavorite,
      }).returning();
      if (!created) throw new Error("Contact insert did not return a row");
      await replaceContactCollections(created.id, input, tx);
      await setContactCustomValues(created.id, userId, input.customFields, tx);
      return [created];
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "contact.created_for_user", resourceType: "contact", resourceId: contact.id, affectedUserId: userId });
    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
