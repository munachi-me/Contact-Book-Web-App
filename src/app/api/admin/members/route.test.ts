import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  requireAdminApi: vi.fn(),
  recordAdminAction: vi.fn(),
  createManagedAuthIdentity: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: mocks.requireAdminApi }));
vi.mock("@/lib/admin-audit", () => ({ recordAdminAction: mocks.recordAdminAction }));
vi.mock("@/lib/member-identities", () => ({
  createManagedAuthIdentity: mocks.createManagedAuthIdentity,
  ManagedAuthIdentityError: class ManagedAuthIdentityError extends Error {
    readonly status: number;
    constructor(message: string, status: number) { super(message); this.status = status; }
  },
}));

import { POST } from "@/app/api/admin/members/route";
import { adminAuditLogs, memberAuthIdentities, userPreferences, users } from "@/db/schema";
import { ManagedAuthIdentityError } from "@/lib/member-identities";

function queueSelectResults(...results: unknown[][]) {
  const pending = [...results];
  mocks.select.mockImplementation(() => {
    const result = pending.shift() ?? [];
    const query = {
      from: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => result),
    };
    return query;
  });
}

function makeTransaction(existingProfile?: { id: string; name: string; email: string }) {
  const inserts: Array<{ table: unknown; values: unknown }> = [];
  let latestUserValues: Record<string, unknown> | undefined;
  const tx = {
    insert(table: unknown) {
      let insertedValues: unknown;
      const builder: Record<string, unknown> = {
        values: vi.fn((value: unknown) => {
          insertedValues = value;
          inserts.push({ table, values: value });
          if (table === users && !Array.isArray(value)) latestUserValues = value as Record<string, unknown>;
          return builder;
        }),
        onConflictDoNothing: vi.fn(() => builder),
        returning: vi.fn(async () => {
          const value = latestUserValues ?? {};
          return [{
            id: value.id,
            name: value.name,
            email: value.email,
            status: value.status,
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
          }];
        }),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(insertedValues).then(resolve, reject),
      };
      return builder;
    },
    select() {
      const query = {
        from: vi.fn(() => query),
        where: vi.fn(() => query),
        limit: vi.fn(async () => existingProfile ? [existingProfile] : []),
      };
      return query;
    },
  };
  return { tx, inserts };
}

function request(body: unknown) {
  return new NextRequest("https://app.example.test/api/admin/members", {
    method: "POST",
    headers: { origin: "https://app.example.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function useTransaction(existingProfile?: { id: string; name: string; email: string }) {
  const transaction = makeTransaction(existingProfile);
  mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));
  return transaction;
}

describe("administrator Managed Auth provisioning", () => {
  beforeEach(() => {
    queueSelectResults();
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
    mocks.recordAdminAction.mockReset().mockResolvedValue(undefined);
    mocks.createManagedAuthIdentity.mockReset().mockImplementation(async (input: { name: string; email: string }) => ({
      id: "neon-identity-id",
      name: input.name,
      email: input.email,
      emailVerified: false,
    }));
  });

  it("links an existing profile using its stable local ID and audits inside the same transaction", async () => {
    const profile = { id: "stable-local-id", name: "Preserved Member Name", email: "Legacy@Example.test" };
    queueSelectResults([profile], []);
    const transaction = useTransaction(profile);

    const response = await POST(request({ name: "Different Submitted Name", email: " LEGACY@example.test " }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.member.id).toBe("stable-local-id");
    expect(body.linkedExistingProfile).toBe(true);
    expect(body.initialPassword).toEqual(expect.any(String));
    expect(mocks.createManagedAuthIdentity).toHaveBeenCalledWith(expect.objectContaining({
      name: "Preserved Member Name",
      email: "legacy@example.test",
      origin: "https://app.example.test",
      password: expect.any(String),
    }));
    expect(transaction.inserts).toContainEqual({
      table: memberAuthIdentities,
      values: { authUserId: "neon-identity-id", userId: "stable-local-id" },
    });
    expect(transaction.inserts.some(({ table }) => table === users)).toBe(false);
    expect(transaction.inserts.some(({ table }) => table === userPreferences)).toBe(true);
    const audit = transaction.inserts.find(({ table }) => table === adminAuditLogs)?.values as Record<string, unknown>;
    expect(audit).toMatchObject({
      adminUsername: "book-admin",
      action: "member.managed_auth_linked",
      resourceId: "stable-local-id",
      affectedMemberId: "stable-local-id",
    });
    expect(JSON.stringify(audit)).not.toMatch(/password|credential|token/i);
    expect(mocks.recordAdminAction).not.toHaveBeenCalled();
  });

  it("creates a new local UUID distinct from the Neon identity ID", async () => {
    queueSelectResults([]);
    const transaction = useTransaction();
    const response = await POST(request({ name: "New Member", email: "new@example.test" }));
    const body = await response.json();
    const localProfile = transaction.inserts.find(({ table }) => table === users)?.values as Record<string, unknown>;
    const identityMap = transaction.inserts.find(({ table }) => table === memberAuthIdentities)?.values;

    expect(response.status).toBe(201);
    expect(localProfile.id).not.toBe("neon-identity-id");
    expect(localProfile.id).toEqual(expect.stringMatching(/^[0-9a-f-]{36}$/i));
    expect(body.member.id).toBe(localProfile.id);
    expect(identityMap).toEqual({ authUserId: "neon-identity-id", userId: localProfile.id });
    expect(body.linkedExistingProfile).toBe(false);
  });

  it("reports a provider identity for reconciliation if the local transaction fails", async () => {
    queueSelectResults([]);
    mocks.transaction.mockRejectedValue(new Error("database transaction failed"));
    const response = await POST(request({ name: "New Member", email: "new@example.test" }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error).toContain("neon-identity-id");
    expect(body.error).toMatch(/do not retry/i);
    expect(body).not.toHaveProperty("initialPassword");
  });

  it("does not provision when the normalized email matches multiple local profiles", async () => {
    queueSelectResults([
      { id: "local-one", name: "One", email: "user@example.test" },
      { id: "local-two", name: "Two", email: "User@Example.test" },
    ]);

    const response = await POST(request({ name: "User", email: "user@example.test" }));
    expect(response.status).toBe(409);
    expect(mocks.createManagedAuthIdentity).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("does not create a second Neon identity for an already linked profile", async () => {
    queueSelectResults([{ id: "stable-local-id", name: "Member", email: "member@example.test" }], [{ authUserId: "existing-neon-id" }]);
    const response = await POST(request({ name: "Member", email: "member@example.test" }));
    expect(response.status).toBe(409);
    expect(mocks.createManagedAuthIdentity).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a provider response for a different email without writing a local identity mapping", async () => {
    mocks.createManagedAuthIdentity.mockResolvedValue({ id: "unexpected-neon-id", name: "Member", email: "other@example.test", emailVerified: false });
    queueSelectResults([]);
    const response = await POST(request({ name: "Member", email: "member@example.test" }));
    expect(response.status).toBe(502);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("returns provider conflicts safely without attempting a local write", async () => {
    mocks.createManagedAuthIdentity.mockRejectedValue(new ManagedAuthIdentityError("That email address is already registered in Managed Auth.", 409));
    queueSelectResults([]);
    const response = await POST(request({ name: "Member", email: "member@example.test" }));
    const body = await response.json();
    expect(response.status).toBe(409);
    expect(body.error).toBe("That email address is already registered in Managed Auth.");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
