import { describe, expect, it } from "vitest";
import { toApiError } from "@/lib/http";
import {
  assertQuotaCapacity,
  FREE_PLAN_LIMITS,
  getPlanLimit,
  getUtcMonthWindow,
  isPlanPurchasable,
  PLAN_CATALOG,
  PLAN_LIST,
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

  it("marks paid prices as unavailable while keeping indicative planned quotas", () => {
    for (const plan of [PLAN_CATALOG.plus, PLAN_CATALOG.pro]) {
      expect(plan.availability).toBe("coming-soon");
      expect(plan.priceLabel).toBeNull();
      expect(plan.priceDisplay).toBe("Coming soon");
      expect(plan.purchaseAvailable).toBe(false);
      expect(plan.plannedLimits).not.toBeNull();
      expect(plan.plannedLimitsIndicative).toBe(true);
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
        upgradeHref: "/settings/plan",
      },
    });
  });

  it("provides UTC month boundaries for monthly import quotas", () => {
    const { start, end } = getUtcMonthWindow(new Date("2026-12-31T23:59:59.000Z"));
    expect(start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("plan presentation and purchase safety", () => {
  it("keeps a stable display order and marks paid tiers as coming soon", () => {
    expect(PLAN_LIST.map((plan) => plan.id)).toEqual(["free", "plus", "pro"]);
    expect(PLAN_LIST.map((plan) => plan.displayOrder)).toEqual([0, 1, 2]);
    expect(PLAN_CATALOG.free.availability).toBe("available");
    expect(PLAN_CATALOG.free.registrationOpen).toBe(true);
    expect(PLAN_CATALOG.plus.availability).toBe("coming-soon");
    expect(PLAN_CATALOG.pro.availability).toBe("coming-soon");
    expect(PLAN_CATALOG.plus.registrationOpen).toBe(false);
    expect(PLAN_CATALOG.pro.registrationOpen).toBe(false);
  });

  it("does not allow any paid plan to be purchased or activated", () => {
    for (const plan of PLAN_LIST) {
      expect(isPlanPurchasable(plan.id)).toBe(false);
    }
  });

  it("shows indicative paid quotas that are larger than Free and uses configured limits when assigned", () => {
    const resources = ["contacts", "groups", "companies", "activeSharingRelationships", "pendingInvitations", "csvImportsPerMonth", "vcardImportsPerMonth"] as const;
    for (const resource of resources) {
      expect(PLAN_CATALOG.plus.plannedLimits?.[resource]).toBeGreaterThan(FREE_PLAN_LIMITS[resource]);
      expect(PLAN_CATALOG.pro.plannedLimits?.[resource]).toBeGreaterThan(PLAN_CATALOG.plus.plannedLimits?.[resource] ?? 0);
      expect(getPlanLimit("plus", resource)).toBe(PLAN_CATALOG.plus.limits[resource]);
      expect(getPlanLimit("pro", resource)).toBe(PLAN_CATALOG.pro.limits[resource]);
    }
    expect(PLAN_CATALOG.plus.storageLimitIndicative).toBe(true);
    expect(PLAN_CATALOG.pro.storageLimitBytes).toBeGreaterThan(PLAN_CATALOG.plus.storageLimitBytes ?? 0);
  });

  it("uses the configured limit for an explicitly assigned plan", () => {
    expect(() => assertQuotaCapacity({ resource: "contacts", current: 100, requested: 1, plan: "pro" })).not.toThrow();
    expect(() => assertQuotaCapacity({ resource: "contacts", current: 10_000, requested: 1, plan: "pro" })).toThrow(QuotaExceededError);
    try {
      assertQuotaCapacity({ resource: "contacts", current: 10_000, requested: 1, plan: "pro" });
    } catch (error) {
      expect(error).toMatchObject({ limit: 10_000, plan: "pro" });
    }
  });

  it("treats paid features as planned, not active", () => {
    expect(PLAN_CATALOG.free.featurePermissions.advancedOrganization).toBe(false);
    expect(PLAN_CATALOG.plus.featurePermissions.advancedOrganization).toBe(true);
    expect(PLAN_CATALOG.pro.featurePermissions.prioritySupport).toBe(true);
  });
});
