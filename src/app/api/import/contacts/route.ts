import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, contactAddresses, contactEmails, contactImportEvents, contactLabels, contactPhones, contactSocialLinks, contacts } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { contactInputSchema } from "@/lib/validation";
import { apiError, readJsonLimited, toApiError } from "@/lib/http";
import { displayName, normalizeBirthday, normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";
import { analyzeImportDuplicates, validateImportCompanies } from "@/lib/import-export/analysis";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";
import { setContactCustomValues } from "@/lib/contacts/custom-fields";

const MAX_IMPORT_BODY_BYTES = 12_000_000;
const requestSchema = z.object({
  rows: z.array(z.unknown()).min(1).max(500),
  format: z.enum(["csv", "vcard"]),
  allowDuplicates: z.boolean().optional().default(false),
  fileName: z.string().trim().max(255).optional(),
});

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_IMPORT_BODY_BYTES) return apiError("Import payload is too large. Split files into smaller batches.", 413);
  try {
    const payload = requestSchema.parse(await readJsonLimited(request, MAX_IMPORT_BODY_BYTES));
    const parsedRows = payload.rows.map((row, index) => ({ index: index + 1, result: contactInputSchema.safeParse(row) }));
    const invalidRows = parsedRows.filter(({ result }) => !result.success).map(({ index, result }) => ({ row: index, errors: result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) }));
    const parsedValidRows = parsedRows.flatMap(({ index, result }) => result.success ? [{ index, data: result.data }] : []);
    const ownership = await validateImportCompanies(access.member.id, parsedValidRows.map(({ index, data }) => ({ row: index, data })));
    invalidRows.push(...ownership.invalidRows);
    const invalidIndexSet = new Set(ownership.invalidRows.map(({ row }) => row));
    const validRows = parsedValidRows.filter(({ index }) => !invalidIndexSet.has(index));
    if (!validRows.length) return NextResponse.json({ imported: 0, invalidRows, duplicates: [], message: "No valid contacts were found." }, { status: 422 });

    const analysis = await analyzeImportDuplicates(access.member.id, validRows.map(({ index, data }) => ({ row: index, data })));
    const toSave = validRows.filter(({ index }) => payload.allowDuplicates || !analysis.duplicateRows.has(index));

    if (toSave.length) {
      await db.transaction(async (tx) => {
        const plan = await lockMemberPlan(tx, access.member!.id);
        assertPlanFeature(plan, payload.format === "csv" ? "csvImport" : "vcardImport");
        await assertQuotaForPlan(tx, access.member!.id, plan, "contacts", toSave.length);
        await assertQuotaForPlan(tx, access.member!.id, plan, payload.format === "csv" ? "csvImportsPerMonth" : "vcardImportsPerMonth", 1);
        const rows = toSave.map(({ data }) => data);
        const inserted = await tx.insert(contacts).values(rows.map((data) => {
          const birthday = normalizeBirthday(data.birthday, data.birthdayHasYear);
          return {
            ownerId: access.member!.id,
            firstName: data.firstName,
            middleName: data.middleName,
            lastName: data.lastName,
            displayName: displayName(data),
            jobTitle: data.jobTitle,
            website: data.website,
            birthday: birthday.birthday,
            birthdayHasYear: birthday.birthdayHasYear,
            companyId: data.companyId ?? null,
            isFavorite: data.isFavorite,
          };
        })).returning({ id: contacts.id });
        const phoneRows = inserted.flatMap(({ id }, index) => rows[index]!.phones.map((entry) => ({ contactId: id, ...entry, normalized: normalizePhone(entry.value) })));
        const emailRows = inserted.flatMap(({ id }, index) => rows[index]!.emails.map((entry) => ({ contactId: id, ...entry, normalized: normalizeEmail(entry.value) })));
        const addressRows = inserted.flatMap(({ id }, index) => rows[index]!.addresses.map((entry) => ({ contactId: id, ...entry })));
        const socialRows = inserted.flatMap(({ id }, index) => rows[index]!.socialLinks.map((entry) => ({ contactId: id, ...entry })));
        const labelRows = inserted.flatMap(({ id }, index) => [...new Set(rows[index]!.labels)].map((label) => ({ contactId: id, label })));
        if (phoneRows.length) await tx.insert(contactPhones).values(phoneRows);
        if (emailRows.length) await tx.insert(contactEmails).values(emailRows);
        if (addressRows.length) await tx.insert(contactAddresses).values(addressRows);
        if (socialRows.length) await tx.insert(contactSocialLinks).values(socialRows);
        if (labelRows.length) await tx.insert(contactLabels).values(labelRows);
        for (const [index, { id }] of inserted.entries()) {
          await setContactCustomValues(id, access.member!.id, rows[index]!.customFields ?? {}, tx);
        }
        if (inserted.length) {
          await tx.insert(contactImportEvents).values({
            userId: access.member!.id,
            format: payload.format,
            importedCount: inserted.length,
            fileName: payload.fileName ?? null,
            invalidCount: invalidRows.length,
            skippedCount: payload.allowDuplicates ? 0 : analysis.duplicates.length,
          });
          await tx.insert(activityLogs).values({ userId: access.member!.id, action: "contacts.imported", resourceType: "contact_import", metadata: { importedCount: inserted.length, duplicateCount: analysis.duplicates.length, invalidCount: invalidRows.length, format: payload.format } });
        }
      });
    }
    return NextResponse.json({ imported: toSave.length, skippedDuplicates: payload.allowDuplicates ? 0 : analysis.duplicates.length, duplicates: analysis.duplicates, invalidRows });
  } catch (error) {
    return toApiError(error);
  }
}
