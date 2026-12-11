import { describe, expect, it } from "vitest";
import { csvFields, mapCsvContacts, normalizeContactUrl, parseContactCsv, splitCsvValues } from "@/lib/import-export/csv";

describe("CSV import mapping", () => {
  it("maps month-day birthdays without inventing a year", () => {
    const parsed = parseContactCsv("Name,Birthday\nAda Lovelace,12-10");
    const [contact] = mapCsvContacts(parsed.rows, parsed.mapping, []);
    expect(contact).toMatchObject({ birthday: "12-10", birthdayHasYear: false });
  });

  it("detects columns and maps names, companies, dates, URLs, and multiple labels", () => {
    const parsed = parseContactCsv([
      "First_Name,Last Name,Email Address,Phone,Company,Birthday,Website,Labels / Tags",
      `Ada,Lovelace,ADA@example.test,"+1 202 555 0123",Acme,1815-12-10,example.test,"math, computing; pioneer | friend"`,
    ].join("\n"));
    const companyOptions = [{ id: "acme-id", name: "ACME" }];
    const contacts = mapCsvContacts(parsed.rows, parsed.mapping, companyOptions);

    expect(parsed.warnings).toEqual([]);
    expect(parsed.mapping).toMatchObject({ firstName: "First_Name", lastName: "Last Name", email: "Email Address", labels: "Labels / Tags" });
    expect(contacts[0]).toMatchObject({
      firstName: "Ada",
      lastName: "Lovelace",
      companyId: "acme-id",
      birthday: "1815-12-10",
      website: "https://example.test",
      emails: [{ value: "ADA@example.test", label: "work" }],
      phones: [{ value: "+1 202 555 0123", label: "mobile" }],
      labels: ["math", "computing", "pioneer", "friend"],
    });
    expect(csvFields.find((field) => field.key === "labels")?.label).toBe("Labels / tags");
  });

  it("splits a full-name column and supports user-selected source columns", () => {
    const parsed = parseContactCsv("Full Contact,Preferred email,Tags\nAda Lovelace,ada@example.test,friend|mentor");
    const mapping = { ...parsed.mapping, firstName: "Full Contact", email: "Preferred email", labels: "Tags" };
    const [contact] = mapCsvContacts(parsed.rows, mapping, []);
    expect(contact).toMatchObject({ firstName: "Ada", lastName: "Lovelace", labels: ["friend", "mentor"] });
  });

  it("surfaces Papa Parse warnings for malformed CSV rows", () => {
    const parsed = parseContactCsv("First Name,Email\nAda,ada@example.test,extra\nGrace,grace@example.test");
    expect(parsed.warnings.length).toBeGreaterThan(0);
    expect(parsed.warnings[0]).toContain("Too many fields");
  });

  it("rejects empty files and normalizes list separators consistently", () => {
    expect(() => parseContactCsv("\n  \n")).toThrow(/no rows or column headers/i);
    expect(splitCsvValues("one, two;three|four\nfive")).toEqual(["one", "two", "three", "four", "five"]);
    expect(normalizeContactUrl(" HTTPS://example.test/path ")).toBe("HTTPS://example.test/path");
    expect(normalizeContactUrl("example.test")).toBe("https://example.test");
  });
});
