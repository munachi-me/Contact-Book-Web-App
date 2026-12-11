import { describe, expect, it } from "vitest";
import { parseVCard } from "@/lib/import-export/vcard";

describe("vCard import parser", () => {
  it("unfolds, unescapes, and maps common vCard 3.0 fields", () => {
    const cards = parseVCard([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Doe;Jane;Q;;",
      "FN:Jane Q Doe",
      "TEL;TYPE=CELL:+1-202-555-0123",
      "EMAIL;TYPE=HOME:jane@example.test",
      "ADR;TYPE=HOME:;;123 Main St;Springfield;IL;62704;USA",
      "BDAY:19900102",
      "ORG:Acme\\, Inc",
      "NOTE:This is a long line that will be folded",
      " across two physical lines",
      "END:VCARD",
    ].join("\r\n"));

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      firstName: "Jane",
      middleName: "Q",
      lastName: "Doe",
      displayName: "Jane Q Doe",
      birthday: "1990-01-02",
      organization: "Acme, Inc",
      phones: [{ value: "+1-202-555-0123", label: "cell" }],
      emails: [{ value: "jane@example.test", label: "home" }],
      addresses: [{ line1: "123 Main St", city: "Springfield", region: "IL", postalCode: "62704", country: "USA" }],
    });
  });

  it("parses multiple cards and ignores text outside VCARD blocks", () => {
    const cards = parseVCard("BEGIN:VCARD\nFN:First Person\nEND:VCARD\nnoise\nBEGIN:VCARD\nFN:Second Person\nEND:VCARD");
    expect(cards).toHaveLength(2);
    expect(cards.map((card) => card.firstName)).toEqual(["First", "Second"]);
  });

  it("keeps vCard month-day birthdays without a year", () => {
    const cards = parseVCard("BEGIN:VCARD\nFN:No Year\nBDAY:--0214\nEND:VCARD");
    expect(cards[0]?.birthday).toBe("02-14");
    expect(cards[0]?.birthdayHasYear).toBe(false);
  });

  it("filters unsafe or unsupported birthday values instead of inventing dates", () => {
    const cards = parseVCard("BEGIN:VCARD\nFN:Only Name\nBDAY:not-a-date\nEND:VCARD");
    expect(cards[0]?.birthday).toBeNull();
  });
});
