import { describe, expect, it } from "vitest";
import { calculateBirthdayDates, todayInTimezone } from "@/lib/birthday-utils";

const contact = (id: string, birthday: string, firstName = id) => ({ id, birthday, firstName, lastName: null, displayName: null });

describe("timezone-aware birthday calculations", () => {
  it("uses the member timezone to identify the local calendar date", () => {
    const instant = new Date("2024-01-01T23:30:00.000Z");
    expect(todayInTimezone("Africa/Lagos", instant)).toBe("2024-01-02");
    expect(todayInTimezone("not/a-timezone", instant)).toBe("2024-01-01");
  });

  it("calculates birthdays today and in the next calendar year", () => {
    const results = calculateBirthdayDates([
      contact("tomorrow", "2000-12-11"),
      contact("today", "1990-12-10"),
      contact("later", "1990-12-31"),
    ], "2026-12-10");
    expect(results.map((item) => [item.id, item.date, item.daysUntil])).toEqual([
      ["today", "2026-12-10", 0],
      ["tomorrow", "2026-12-11", 1],
      ["later", "2026-12-31", 21],
    ]);
  });

  it("moves leap-day birthdays to March 1 in non-leap years", () => {
    expect(calculateBirthdayDates([contact("leap", "2000-02-29")], "2023-02-28")[0]).toMatchObject({ date: "2023-03-01", daysUntil: 1 });
    expect(calculateBirthdayDates([contact("leap", "2000-02-29")], "2024-02-29")[0]).toMatchObject({ date: "2024-02-29", daysUntil: 0 });
  });

  it("sorts upcoming dates before names and uses names as a tie breaker", () => {
    const results = calculateBirthdayDates([contact("Zoe", "1990-05-15", "Zoe"), contact("Ada", "1980-05-15", "Ada")], "2026-05-01");
    expect(results.map((item) => item.firstName)).toEqual(["Ada", "Zoe"]);
  });
});
