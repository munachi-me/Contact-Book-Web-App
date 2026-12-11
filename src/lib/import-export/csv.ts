import Papa from "papaparse";
import { contactInputSchema } from "@/lib/validation";

export type CsvMappingField = "firstName" | "lastName" | "middleName" | "phone" | "email" | "company" | "jobTitle" | "website" | "birthday" | "address" | "labels";
export type CsvMapping = Record<CsvMappingField, string>;
export type CsvContactInput = ReturnType<typeof contactInputSchema.parse>;
export type CsvCompanyOption = { id: string; name: string };
export type CsvSourceRow = Record<string, string>;

export const csvFields: { key: CsvMappingField; label: string; patterns: RegExp[] }[] = [
  { key: "firstName", label: "First name", patterns: [/first.?name/i, /given/i, /^name$/i] },
  { key: "lastName", label: "Last name", patterns: [/last.?name/i, /family/i, /surname/i] },
  { key: "middleName", label: "Middle name", patterns: [/middle/i] },
  { key: "phone", label: "Phone number", patterns: [/phone/i, /mobile/i, /tel/i] },
  { key: "email", label: "Email address", patterns: [/e.?mail/i] },
  { key: "company", label: "Company", patterns: [/company/i, /organization/i, /^org$/i] },
  { key: "jobTitle", label: "Job title", patterns: [/job.?title/i, /title/i, /role/i] },
  { key: "website", label: "Website", patterns: [/website/i, /url/i, /web/i] },
  { key: "birthday", label: "Birthday", patterns: [/birth/i, /birthday/i] },
  { key: "address", label: "Address", patterns: [/address/i, /street/i] },
  { key: "labels", label: "Labels / tags", patterns: [/labels?/i, /tags?/i] },
];

function guessHeader(headers: string[], patterns: RegExp[]) {
  return headers.find((header) => patterns.some((pattern) => pattern.test(header.trim().replaceAll("_", " ")))) ?? "";
}

function normalizeDate(value: string) {
  const date = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const us = date.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (us) return `${us[3]}-${us[1]!.padStart(2, "0")}-${us[2]!.padStart(2, "0")}`;
  const monthDay = date.match(/^(\d{1,2})[/.\-](\d{1,2})$/);
  if (monthDay) return `${monthDay[1]!.padStart(2, "0")}-${monthDay[2]!.padStart(2, "0")}`;
  return "";
}

export function normalizeContactUrl(value: string) {
  const text = value.trim();
  if (!text) return "";
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

export function splitCsvValues(value: string) {
  return value.split(/[,;|\n]+/).map((part) => part.trim()).filter(Boolean);
}

export function parseContactCsv(text: string) {
  const parsed = Papa.parse<CsvSourceRow>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });
  const rows = parsed.data.filter((row) => Object.values(row).some((value) => String(value ?? "").trim()));
  const headers = parsed.meta.fields ?? [];
  if (!rows.length || !headers.length) throw new Error("No rows or column headers were found in this CSV.");
  const mapping = Object.fromEntries(csvFields.map(({ key, patterns }) => [key, guessHeader(headers, patterns)])) as CsvMapping;
  const warnings = parsed.errors.slice(0, 5).map((item) => `Row ${item.row}: ${item.message}`);
  return { headers, rows, mapping, warnings };
}

export function mapCsvContacts(rows: CsvSourceRow[], mapping: CsvMapping, companyOptions: CsvCompanyOption[], customFields: { id: string; label: string; key: string }[] = []): CsvContactInput[] {
  return rows.map((row) => {
    const read = (key: CsvMappingField) => mapping[key] ? String(row[mapping[key]] ?? "").trim() : "";
    const fullName = read("firstName");
    const fullParts = fullName.split(/\s+/).filter(Boolean);
    const hasSeparateFirst = /first|given/i.test(mapping.firstName);
    const firstValue = hasSeparateFirst ? fullName : fullParts[0] || "Imported contact";
    const lastValue = read("lastName") || (!hasSeparateFirst ? fullParts.slice(1).join(" ") : "");
    const companyName = read("company").toLowerCase();
    const companyId = companyOptions.find((company) => company.name.toLowerCase() === companyName)?.id ?? null;
    const phones = splitCsvValues(read("phone")).map((value) => ({ value, label: "mobile" }));
    const emails = splitCsvValues(read("email")).map((value) => ({ value, label: "work" }));
    const address = read("address");
    const website = read("website");
    const birthday = normalizeDate(read("birthday"));
    const customValues: Record<string, string> = {};
    for (const field of customFields) {
      const header = Object.keys(row).find((key) => key.trim().toLowerCase() === field.label.toLowerCase() || key.trim().toLowerCase() === field.key.toLowerCase());
      if (header && String(row[header] ?? "").trim()) customValues[field.id] = String(row[header]).trim();
    }
    return {
      firstName: firstValue || "Imported contact",
      middleName: read("middleName") || null,
      lastName: lastValue || null,
      displayName: null,
      jobTitle: read("jobTitle") || null,
      website: website ? normalizeContactUrl(website) : null,
      birthday: birthday || null,
      companyId,
      birthdayHasYear: birthday.length !== 5,
      isFavorite: false,
      phones,
      emails,
      addresses: address ? [{ label: "home", line1: address, line2: null, city: null, region: null, postalCode: null, country: null }] : [],
      socialLinks: [],
      labels: splitCsvValues(read("labels")),
      customFields: customValues,
    } as CsvContactInput;
  });
}
