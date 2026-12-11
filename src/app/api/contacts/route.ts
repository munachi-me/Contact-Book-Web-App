import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, companies, contacts } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { contactInputSchema, paginationSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { displayName, normalizeBirthday } from "@/lib/contacts/normalize";
import { findContactDuplicates, listContacts, replaceContactCollections } from "@/lib/contacts/repository";
import { assertMemberQuota } from "@/lib/subscriptions/quota";
import { setContactCustomValues } from "@/lib/contacts/custom-fields";

const createContactSchema = contactInputSchema.extend({ allowDuplicates: z.boolean().optional() });

export async function GET(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const favorite = query.get("favorite");
    const rawGroupId = query.get("groupId") || undefined;
    const groupCheck = rawGroupId ? z.string().uuid().safeParse(rawGroupId) : undefined;
    if (groupCheck && !groupCheck.success) return apiError("Group selection is invalid.", 422);
    const result = await listContacts({
      ownerId: access.member.id,
      search: query.get("q") ?? undefined,
      favorite: favorite === "true" ? true : favorite === "false" ? false : undefined,
      groupId: groupCheck?.success ? groupCheck.data : undefined,
      companyId: query.get("companyId") || undefined,
      sort: query.get("sort") === "recent" ? "recent" : query.get("sort") === "added" ? "added" : query.get("sort") === "favorites" ? "favorites" : "name",
      page,
      pageSize,
    });
    return NextResponse.json(result);
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const parsed = createContactSchema.parse(await request.json());
    const { allowDuplicates = false, ...input } = parsed;
    if (input.companyId) {
      const [ownedCompany] = await db.select({ id: companies.id }).from(companies)
        .where(and(eq(companies.id, input.companyId), eq(companies.ownerId, access.member.id))).limit(1);
      if (!ownedCompany) return apiError("Choose one of your own companies.", 422);
    }
    const birthday = normalizeBirthday(input.birthday, input.birthdayHasYear);
    const duplicateMatches = await findContactDuplicates(access.member.id, input);
    if (duplicateMatches.length && !allowDuplicates) {
      return NextResponse.json({ error: "Possible duplicate contact found.", duplicates: duplicateMatches }, { status: 409 });
    }
    const [created] = await db.transaction(async (tx) => {
      await assertMemberQuota(tx, access.member!.id, "contacts", 1);
      const [contact] = await tx.insert(contacts).values({
        ownerId: access.member!.id,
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
      if (!contact) throw new Error("Contact insert did not return a row");
      await replaceContactCollections(contact.id, input, tx);
      await setContactCustomValues(contact.id, access.member!.id, input.customFields, tx);
      return [contact];
    });
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.created", resourceType: "contact", resourceId: created.id });
    return NextResponse.json({ contact: created, duplicateWarning: duplicateMatches.length > 0 }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
