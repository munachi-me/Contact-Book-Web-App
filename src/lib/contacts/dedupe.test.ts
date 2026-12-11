import { describe, expect, it } from "vitest";
import { compareDuplicatePair, nameSimilarity } from "@/lib/contacts/dedupe";

const base = { id: "a", name: "Ada Lovelace", emails: ["ada@example.com"], phones: ["+1 202 555 0100"], companyId: "company-1", birthday: "1815-12-10" };

describe("duplicate detection", () => {
  it("matches exact normalized emails and phones", () => {
    expect(compareDuplicatePair(base, { ...base, id: "b", name: "A. Lovelace", emails: ["ADA@example.com"], phones: ["+1 (202) 555-0100"] })).toMatchObject({ score: 100 });
    expect(compareDuplicatePair(base, { ...base, id: "b", name: "A. Lovelace", emails: ["ADA@example.com"], phones: ["+1 (202) 555-0100"] })?.reasons).toEqual(expect.arrayContaining(["email", "phone"]));
  });

  it("does not flag people who only have a similar name", () => {
    expect(compareDuplicatePair({ ...base, id: "a", emails: [], phones: [], companyId: null }, { ...base, id: "b", name: "Ada Lovelace-Smith", emails: [], phones: [], companyId: null })).toBeNull();
  });

  it("allows an exact name plus company without contact identifiers", () => {
    expect(compareDuplicatePair({ ...base, emails: [], phones: [] }, { ...base, id: "b", emails: [], phones: [] })).toMatchObject({ score: 35, strongIdentifier: false });
  });

  it("normalizes accents and punctuation for name similarity", () => {
    expect(nameSimilarity("Renée O'Connor", "renee o connor")).toBe(1);
  });
});
