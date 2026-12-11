import { describe, expect, it } from "vitest";
import { displayName, escapeCsvCell, normalizeBirthday, normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";

describe("contact normalization", () => {
  it("normalizes email casing and surrounding whitespace", () => {
    expect(normalizeEmail("  ADA.Example@Example.COM  ")).toBe("ada.example@example.com");
  });

  it("keeps an international prefix and strips phone punctuation", () => {
    expect(normalizePhone("+1 (202) 555-0123")).toBe("+12025550123");
    expect(normalizePhone("0044 20 7946 0958")).toBe("+442079460958");
  });

  it("prefers an explicit display name and otherwise joins name parts", () => {
    expect(displayName({ firstName: "Ada", middleName: "M.", lastName: "Lovelace" })).toBe("Ada M. Lovelace");
    expect(displayName({ firstName: "Ada", displayName: "  Countess Ada  " })).toBe("Countess Ada");
  });

  it("stores month-day birthdays without inventing a visible birth year", () => {
    expect(normalizeBirthday("12-10", true)).toEqual({ birthday: "2000-12-10", birthdayHasYear: false });
    expect(normalizeBirthday("1990-12-10", true)).toEqual({ birthday: "1990-12-10", birthdayHasYear: true });
    expect(normalizeBirthday("1990-12-10", false)).toEqual({ birthday: "1990-12-10", birthdayHasYear: false });
    expect(normalizeBirthday(null)).toEqual({ birthday: null, birthdayHasYear: true });
  });

  it("quotes CSV cells and neutralizes formula-like values", () => {
    expect(escapeCsvCell("Ada, Lovelace")).toBe('"Ada, Lovelace"');
    expect(escapeCsvCell('=HYPERLINK("https://example.test")')).toBe('"\'=HYPERLINK(""https://example.test"")"');
    expect(escapeCsvCell("  +cmd|' /C calc" )).toBe('"\'  +cmd|\' /C calc"');
  });
});
