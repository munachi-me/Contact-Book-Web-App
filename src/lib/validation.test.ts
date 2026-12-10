import { describe, expect, it } from "vitest";
import { contactInputSchema, groupInputSchema, isoCalendarDateSchema, preferencesInputSchema } from "@/lib/validation";

describe("contact validation", () => {
  it("accepts a complete date and rejects impossible birthdays", () => {
    expect(isoCalendarDateSchema.safeParse("2000-02-29").success).toBe(true);
    expect(isoCalendarDateSchema.safeParse("1900-02-29").success).toBe(false);
    expect(isoCalendarDateSchema.safeParse("2026-04-31").success).toBe(false);
  });

  it("normalizes optional contact fields and defaults collections", () => {
    const result = contactInputSchema.parse({ firstName: " Ada ", birthday: "1815-12-10" });
    expect(result.firstName).toBe("Ada");
    expect(result.middleName).toBeNull();
    expect(result.phones).toEqual([]);
    expect(result.isFavorite).toBe(false);
  });

  it("rejects malformed emails and invalid date values", () => {
    expect(contactInputSchema.safeParse({ firstName: "Ada", emails: [{ value: "not-an-email", label: "work" }] }).success).toBe(false);
    expect(contactInputSchema.safeParse({ firstName: "Ada", birthday: "2025-02-29" }).success).toBe(false);
  });
});

describe("ownership-sensitive request schemas", () => {
  it("does not accept a caller-supplied owner in group data", () => {
    const result = groupInputSchema.parse({ name: "Friends", ownerId: "attacker", contactIds: [] });
    expect(result).not.toHaveProperty("ownerId");
  });

  it("only accepts the supported birthday reminder schedule", () => {
    expect(preferencesInputSchema.safeParse({ birthdayReminderDays: [0, 1, 3, 7] }).success).toBe(true);
    expect(preferencesInputSchema.safeParse({ birthdayReminderDays: [2] }).success).toBe(false);
  });
});
