import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  requireAdminApi: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { transaction: mocks.transaction } }));
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: mocks.requireAdminApi }));

import { PATCH } from "@/app/api/admin/members/[memberId]/subscription/route";
import { adminAuditLogs } from "@/db/schema";

type Plan = "free" | "plus" | "pro";

function useTransaction(plan: Plan | null, failAudit = false) {
  const operations: string[] = [];
  const auditEntries: Array<{ table: unknown; values: unknown }> = [];
  const state: { updateValues?: unknown; committed: boolean } = { committed: false };

  const selectBuilder = {
    from: vi.fn(() => selectBuilder),
    where: vi.fn(() => selectBuilder),
    for: vi.fn(() => selectBuilder),
    limit: vi.fn(async () => {
      operations.push("locked-read");
      return plan ? [{ plan }] : [];
    }),
  };
  const tx = {
    select: vi.fn(() => selectBuilder),
    update: vi.fn(() => ({
      set: vi.fn((values: unknown) => {
        state.updateValues = values;
        const updateBuilder = {
          where: vi.fn(() => updateBuilder),
          returning: vi.fn(async () => {
            operations.push("plan-updated");
            return [{ plan: "free" }];
          }),
        };
        return updateBuilder;
      }),
    })),
    insert: vi.fn((table: unknown) => ({
      values: vi.fn(async (values: unknown) => {
        operations.push("audit-recorded");
        auditEntries.push({ table, values });
        if (failAudit) throw new Error("Audit storage unavailable.");
      }),
    })),
  };

  mocks.transaction.mockImplementation(async (callback) => {
    try {
      const result = await callback(tx);
      state.committed = true;
      return result;
    } catch (error) {
      state.committed = false;
      throw error;
    }
  });

  return { operations, auditEntries, state };
}

function request(body: unknown) {
  return new NextRequest("https://app.example.test/api/admin/members/member-123/subscription", {
    method: "PATCH",
    headers: { origin: "https://app.example.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function context() {
  return { params: Promise.resolve({ memberId: "member-123" }) };
}

describe("administrator subscription reset", () => {
  beforeEach(() => {
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
  });

  it("resets a paid plan and writes the audit row inside the same transaction", async () => {
    const transaction = useTransaction("plus");

    const response = await PATCH(request({ action: "reset-to-free" }), context());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ subscriptionPlan: "free", changed: true, override: false });
    expect(transaction.state.updateValues).toEqual(expect.objectContaining({ subscriptionPlan: "free" }));
    expect(transaction.auditEntries).toEqual([{
      table: adminAuditLogs,
      values: {
        adminUsername: "book-admin",
        action: "member.subscription_reset_to_free",
        resourceType: "member_subscription",
        resourceId: "member-123",
        affectedMemberId: "member-123",
        metadata: { previousPlan: "plus", nextPlan: "free" },
      },
    }]);
    expect(transaction.operations).toEqual(["locked-read", "plan-updated", "audit-recorded"]);
    expect(transaction.state.committed).toBe(true);
    expect(mocks.transaction).toHaveBeenCalledOnce();
  });

  it("does not write an audit event when the member is already on Free", async () => {
    const transaction = useTransaction("free");

    const response = await PATCH(request({ action: "reset-to-free" }), context());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ subscriptionPlan: "free", changed: false, override: false });
    expect(transaction.state.updateValues).toBeUndefined();
    expect(transaction.auditEntries).toEqual([]);
  });

  it("returns not found without updating or auditing a missing member", async () => {
    const transaction = useTransaction(null);

    const response = await PATCH(request({ action: "reset-to-free" }), context());

    expect(response.status).toBe(404);
    expect(transaction.state.updateValues).toBeUndefined();
    expect(transaction.auditEntries).toEqual([]);
  });

  it("does not commit the reset if its audit write fails", async () => {
    const transaction = useTransaction("pro", true);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const response = await PATCH(request({ action: "reset-to-free" }), context());

      expect(response.status).toBe(500);
      expect(transaction.state.committed).toBe(false);
      expect(transaction.operations).toEqual(["locked-read", "plan-updated", "audit-recorded"]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("rejects unsupported actions before opening a transaction", async () => {
    const response = await PATCH(request({ action: "assign-paid-plan" }), context());

    expect(response.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
