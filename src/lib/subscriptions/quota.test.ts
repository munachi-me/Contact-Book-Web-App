import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuotaExceededError } from "@/lib/subscriptions/plans";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock("@/db", () => ({ db: { select: mocks.select } }));

import { companies, contactImportEvents, contactShares, contacts, groupShares, groups, shareInvitations, users } from "@/db/schema";
import { assertMemberQuota, assertQuotaForPlan, type QuotaSelectExecutor } from "@/lib/subscriptions/quota";
import { FREE_PLAN_LIMITS, getUtcMonthWindow } from "@/lib/subscriptions/plans";

type QueryResult = { table: unknown; rows: unknown[] };

function configureSelect(results: QueryResult[]) {
  const pending = [...results];
  const lockClauses: string[] = [];
  mocks.select.mockImplementation(() => {
    let table: unknown;
    const takeRows = () => {
      const index = pending.findIndex((result) => result.table === table);
      if (index < 0) return [];
      const [result] = pending.splice(index, 1);
      return result?.rows ?? [];
    };
    const query = {
      from: vi.fn((value: unknown) => { table = value; return query; }),
      where: vi.fn(() => query),
      for: vi.fn((mode: string) => { lockClauses.push(mode); return query; }),
      limit: vi.fn(async () => takeRows()),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(takeRows()).then(resolve, reject),
    };
    return query;
  });
  return lockClauses;
}

describe("atomic quota checks", () => {
  beforeEach(() => mocks.select.mockReset());

  it("takes a row lock before counting and allows a request exactly at capacity", async () => {
    const locks = configureSelect([
      { table: users, rows: [{ plan: "free" }] },
      { table: contacts, rows: [{ value: 99 }] },
    ]);
    const executor = { select: mocks.select } as unknown as QuotaSelectExecutor;

    await expect(assertMemberQuota(executor, "member-1", "contacts", 1)).resolves.toMatchObject({ current: 99 });
    expect(locks).toEqual(["update"]);
  });

  it("rejects creation when the locked count plus request exceeds the plan", async () => {
    const locks = configureSelect([
      { table: users, rows: [{ plan: "free" }] },
      { table: contacts, rows: [{ value: 100 }] },
    ]);
    const executor = { select: mocks.select } as unknown as QuotaSelectExecutor;

    await expect(assertMemberQuota(executor, "member-1", "contacts", 1)).rejects.toBeInstanceOf(QuotaExceededError);
    expect(locks).toEqual(["update"]);
  });
});

describe("Free plan resource limits", () => {
  beforeEach(() => mocks.select.mockReset());
  const executor = { select: mocks.select } as unknown as QuotaSelectExecutor;

  it("enforces the group limit", async () => {
    configureSelect([{ table: groups, rows: [{ value: FREE_PLAN_LIMITS.groups }] }]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "groups")).rejects.toBeInstanceOf(QuotaExceededError);

    mocks.select.mockReset();
    configureSelect([{ table: groups, rows: [{ value: FREE_PLAN_LIMITS.groups - 1 }] }]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "groups")).resolves.toMatchObject({ current: 4 });
  });

  it("enforces the company limit", async () => {
    configureSelect([{ table: companies, rows: [{ value: FREE_PLAN_LIMITS.companies }] }]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "companies")).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it("counts contact and group shares together for the sharing limit", async () => {
    configureSelect([
      { table: contactShares, rows: [{ value: 17 }] },
      { table: groupShares, rows: [{ value: 3 }] },
    ]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "activeSharingRelationships")).rejects.toBeInstanceOf(QuotaExceededError);

    mocks.select.mockReset();
    configureSelect([
      { table: contactShares, rows: [{ value: 17 }] },
      { table: groupShares, rows: [{ value: 2 }] },
    ]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "activeSharingRelationships")).resolves.toMatchObject({ current: 19 });
  });

  it("enforces the pending invitation limit", async () => {
    configureSelect([{ table: shareInvitations, rows: [{ value: FREE_PLAN_LIMITS.pendingInvitations }] }]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "pendingInvitations")).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it("enforces monthly CSV and vCard import limits and exposes the reset date", async () => {
    const { end } = getUtcMonthWindow(new Date("2026-12-10T12:00:00Z"));
    for (const resource of ["csvImportsPerMonth", "vcardImportsPerMonth"] as const) {
      mocks.select.mockReset();
      configureSelect([{ table: contactImportEvents, rows: [{ value: 3 }] }]);
      await expect(assertQuotaForPlan(executor, "member-1", "free", resource, 1, new Date("2026-12-10T12:00:00Z"))).rejects.toBeInstanceOf(QuotaExceededError);

      mocks.select.mockReset();
      configureSelect([{ table: contactImportEvents, rows: [{ value: 2 }] }]);
      await expect(assertQuotaForPlan(executor, "member-1", "free", resource, 1, new Date("2026-12-10T12:00:00Z"))).resolves.toMatchObject({ current: 2, resetAt: end });
    }
  });

  it("restores capacity after records are permanently deleted", async () => {
    configureSelect([{ table: contacts, rows: [{ value: FREE_PLAN_LIMITS.contacts - 1 }] }]);
    await expect(assertQuotaForPlan(executor, "member-1", "free", "contacts")).resolves.toMatchObject({ current: 99 });
  });
});
