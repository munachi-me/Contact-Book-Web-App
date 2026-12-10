import { describe, expect, it } from "vitest";
import { toApiError } from "@/lib/http";
import {
  assertQuotaCapacity,
  FREE_PLAN_LIMITS,
  getUtcMonthWindow,
  PLAN_CATALOG,
  QuotaExceededError,
} from "@/lib/subscriptions/plans";

describe("subscription plan metadata", () => {
  it("centralizes the Free plan limits and included features", () => {
    expect(FREE_PLAN_LIMITS).toMatchObject({
      contacts: 100,
      groups: 5,
      companies: 10,
      activeSharingRelationships: 20,
      pendingInvitations: 10,
      csvImportsPerMonth: 3,
      vcardImportsPerMonth: 3,
      imageUploadBytes: 2 * 1024 * 1024,
      profilePictures: 1,
    });
    expect(PLAN_CATALOG.free.highlights.join(" ")).toMatch(/100 contacts/);
    expect(PLAN_CATALOG.free.highlights.join(" ")).toMatch(/3 CSV imports/);
  });

  it("does not invent paid prices or final numeric quotas", () => {
    for (const plan of [PLAN_CATALOG.plus, PLAN_CATALOG.pro]) {
      expect(plan.availability).toBe("coming-soon");
      expect(plan.priceLabel).toBeNull();
      expect(plan.limits).toBeNull();
    }
  });

  it("allows a mutation that fits exactly and returns a structured error when it exceeds the limit", () => {
    expect(() => assertQuotaCapacity({ resource: "contacts", current: 99, requested: 1 })).not.toThrow();

    try {
      assertQuotaCapacity({ resource: "contacts", current: 100, requested: 1 });
      throw new Error("Expected quota check to reject the request.");
    } catch (error) {
      expect(error).toBeInstanceOf(QuotaExceededError);
      expect(error).toMatchObject({
        code: "QUOTA_EXCEEDED",
        resource: "contacts",
        limit: 100,
        current: 100,
        requested: 1,
        plan: "free",
      });
    }
  });

  it("serializes quota failures with a stable API shape", async () => {
    const resetAt = new Date("2027-01-01T00:00:00.000Z");
    const response = toApiError(new QuotaExceededError({
      resource: "csvImportsPerMonth",
      limit: 3,
      current: 3,
      requested: 1,
      plan: "free",
      message: "The Free plan allows 3 CSV imports this month.",
      resetAt,
    }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      code: "QUOTA_EXCEEDED",
      error: "The Free plan allows 3 CSV imports this month.",
      quota: {
        resource: "csvImportsPerMonth",
        current: 3,
        limit: 3,
        requested: 1,
        plan: "free",
        resetsAt: "2027-01-01T00:00:00.000Z",
        upgradeHref: "/plans",
      },
    });
  });

  it("provides UTC month boundaries for monthly import quotas", () => {
    const { start, end } = getUtcMonthWindow(new Date("2026-12-31T23:59:59.000Z"));
    expect(start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});
