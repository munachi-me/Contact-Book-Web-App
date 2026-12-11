import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, companies, groupMembers, groups } from "@/db/schema";
import { getOwnedContactsByIds, listContacts } from "@/lib/contacts/repository";
import { escapeCsvCell } from "@/lib/contacts/normalize";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { assertPlanFeature, getMemberPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getCustomValuesForContacts, listCustomFields } from "@/lib/contacts/custom-fields";

function escapeVCard(value: unknown) {
  return String(value ?? "").replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
}

function foldLine(line: string) {
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    if (new TextEncoder().encode(current + char).length > 72) {
      parts.push(current);
      current = ` ${char}`;
    } else current += char;
  }
  parts.push(current);
  return parts.join("\r\n");
}

export async function GET(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const plan = await getMemberPlanDefinition(access.member.id);
    assertPlanFeature(plan, "exports");
    const query = request.nextUrl.searchParams;
    const format = query.get("format") === "vcard" ? "vcard" : "csv";
    const rawIds = [...query.getAll("id"), ...query.getAll("ids")].flatMap((value) => value.split(",")).filter(Boolean);
    const ids = z.array(z.string().uuid()).max(500).safeParse(rawIds);
    if (!ids.success) return apiError("Selected contacts are invalid or exceed the 500-contact export limit.", 422);
    const rawGroupId = query.get("groupId") || undefined;
    const groupResult = rawGroupId ? z.string().uuid().safeParse(rawGroupId) : undefined;
    if (groupResult && !groupResult.success) return apiError("Group selection is invalid.", 422);
    const groupId = groupResult?.success ? groupResult.data : undefined;
    const favorite = query.get("favorite") === "true" ? true : undefined;
    const birthdayMonthValue = query.get("birthdayMonth") ? Number(query.get("birthdayMonth")) : undefined;
    const birthdayMonth = birthdayMonthValue && birthdayMonthValue >= 1 && birthdayMonthValue <= 12 ? birthdayMonthValue : undefined;
    const missingParam = query.get("missing");
    const missing = missingParam === "email" || missingParam === "phone" || missingParam === "company" || missingParam === "any" ? missingParam : undefined;
    const updatedWithinParam = query.get("updatedWithin");
    const updatedWithin = updatedWithinParam === "7" ? 7 : updatedWithinParam === "30" ? 30 : updatedWithinParam === "90" ? 90 : undefined;
    const hasReminder = query.get("hasReminder") === "true" ? true : undefined;
    if (groupId) {
      const [ownedGroup] = await db.select({ id: groups.id }).from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, access.member.id))).limit(1);
      if (!ownedGroup) return apiError("Group not found.", 404);
    }
    let rows: Awaited<ReturnType<typeof getOwnedContactsByIds>>;
    if (ids.data.length) {
      rows = await getOwnedContactsByIds(access.member.id, ids.data);
      if (groupId) {
        const membership = await db.select({ contactId: groupMembers.contactId }).from(groupMembers)
          .where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.contactId, ids.data)));
        const membershipIds = new Set(membership.map((entry) => entry.contactId));
        rows = rows.filter((contact) => membershipIds.has(contact.id));
      }
    } else {
      const all: Awaited<ReturnType<typeof listContacts>>["contacts"] = [];
      let page = 1;
      let total = 0;
      do {
        const result = await listContacts({ ownerId: access.member.id, search: query.get("q") ?? undefined, groupId, companyId: query.get("companyId") || undefined, favorite, page, pageSize: 100, label: query.get("label") || undefined, birthdayMonth, missing, hasReminder, updatedWithin });
        all.push(...result.contacts);
        total = result.total;
        page += 1;
      } while (all.length < total && page <= 1000);
      rows = all;
    }
    const [customFields, customValues] = await Promise.all([listCustomFields(access.member.id), getCustomValuesForContacts(rows.map((contact) => contact.id))]);
    const linkedCompanyIds = [...new Set(rows.flatMap((contact) => contact.companyId ? [contact.companyId] : []))];
    const linkedCompanies = linkedCompanyIds.length
      ? await db.select({ id: companies.id, name: companies.name }).from(companies).where(and(eq(companies.ownerId, access.member.id), inArray(companies.id, linkedCompanyIds)))
      : [];
    const companyNames = new Map(linkedCompanies.map((company) => [company.id, company.name]));
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contacts.exported", resourceType: "contact_export", metadata: { format, count: rows.length } });
    const filename = `contact-book-${new Date().toISOString().slice(0, 10)}.${format === "csv" ? "csv" : "vcf"}`;
    if (format === "csv") {
      const header = ["First Name", "Middle Name", "Last Name", "Display Name", "Phones", "Emails", "Company", "Job Title", "Website", "Birthday", "Addresses", "Social Links", "Labels", "Favorite", ...customFields.map((field) => field.label)];
      const lines = [header.map(escapeCsvCell).join(","), ...rows.map((contact) => [
        contact.firstName, contact.middleName, contact.lastName, contact.displayName,
        contact.phones.map((phone) => `${phone.label}:${phone.value}`).join("; "),
        contact.emails.map((email) => `${email.label}:${email.value}`).join("; "),
        contact.companyId ? companyNames.get(contact.companyId) ?? "" : "", contact.jobTitle, contact.website, contact.birthday ? (contact.birthdayHasYear ? contact.birthday : contact.birthday.slice(5)) : "",
        contact.addresses.map((address) => [address.line1, address.line2, address.city, address.region, address.postalCode, address.country].filter(Boolean).join(" ")).join("; "),
        contact.socialLinks.map((link) => `${link.platform}:${link.url}`).join("; "),
        contact.labels.join("; "), contact.isFavorite ? "true" : "false",
        ...customFields.map((field) => customValues.get(contact.id)?.[field.id] ?? ""),
      ].map(escapeCsvCell).join(","))];
      return new NextResponse(`\uFEFF${lines.join("\r\n")}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
    }
    const version = query.get("version") === "4.0" ? "4.0" : "3.0";
    const cards = rows.map((contact) => {
      const name = contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ");
      const lines = ["BEGIN:VCARD", `VERSION:${version}`, `FN:${escapeVCard(name)}`, `N:${escapeVCard(contact.lastName)};${escapeVCard(contact.firstName)};${escapeVCard(contact.middleName)};;`];
      for (const phone of contact.phones) lines.push(`TEL;TYPE=${escapeVCard(phone.label)}:${escapeVCard(phone.value)}`);
      for (const email of contact.emails) lines.push(`EMAIL;TYPE=${escapeVCard(email.label)}:${escapeVCard(email.value)}`);
      if (contact.jobTitle) lines.push(`TITLE:${escapeVCard(contact.jobTitle)}`);
      if (contact.website) lines.push(`URL:${escapeVCard(contact.website)}`);
      if (contact.birthday) lines.push(contact.birthdayHasYear ? `BDAY:${contact.birthday.replaceAll("-", "")}` : `BDAY:--${contact.birthday.slice(5).replaceAll("-", "")}`);
      if (contact.companyId && companyNames.has(contact.companyId)) lines.push(`ORG:${escapeVCard(companyNames.get(contact.companyId))}`);
      for (const address of contact.addresses) lines.push(`ADR;TYPE=${escapeVCard(address.label)}:;;${escapeVCard(address.line1)};${escapeVCard(address.city)};${escapeVCard(address.region)};${escapeVCard(address.postalCode)};${escapeVCard(address.country)}`);
      for (const social of contact.socialLinks) lines.push(`X-SOCIALPROFILE;TYPE=${escapeVCard(social.platform)}:${escapeVCard(social.url)}`);
      lines.push("END:VCARD");
      return lines.map(foldLine).join("\r\n");
    });
    return new NextResponse(cards.join("\r\n"), { headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    return toApiError(error);
  }
}
