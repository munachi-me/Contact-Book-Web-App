import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuotaExceededError } from "@/lib/subscriptions/plans";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock("@/db", () => ({ db: { select: mocks.select } }));

import { contacts, users } from "@/db/schema";
import { assertMemberQuota, type QuotaSelectExecutor } from "@/lib/subscriptions/quota";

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
