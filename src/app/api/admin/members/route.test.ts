import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  requireAdminApi: vi.fn(),
  generateCredentialSetupToken: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: mocks.requireAdminApi }));
vi.mock("@/lib/admin-audit", () => ({ recordAdminAction: vi.fn() }));
vi.mock("@/lib/auth", () => ({ generateCredentialSetupToken: mocks.generateCredentialSetupToken }));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));
vi.mock("@/lib/server-config", () => ({ getAppOrigin: () => "https://app.example.test" }));
vi.mock("@/lib/member-session", () => ({
  toSafeMember: (member: Record<string, unknown>) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
    createdAt: member.createdAt,
  }),
}));

import { POST } from "@/app/api/admin/members/route";
import { adminAuditLogs, memberSessions, users } from "@/db/schema";

const setupExpiresAt = new Date("2026-01-02T00:00:00.000Z");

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

function request(body: unknown, origin = "https://app.example.test") {
  return new NextRequest("https://app.example.test/api/admin/members", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeTransaction(input: {
  existingProfile?: { id: string; passwordHash: string | null; requiresCredentialSetup: boolean };
  existingMember?: Record<string, unknown>;
}) {
  const inserts: Array<{ table: unknown; values: unknown }> = [];
  const updates: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  let latestUserValues: Record<string, unknown> | undefined;
  let updateValues: Record<string, unknown> | undefined;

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
          const values = table === users ? latestUserValues ?? {} : {};
          return table === users ? [{
            ...values,
            status: "active",
            subscriptionPlan: "free",
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
          }] : [];
        }),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(insertedValues).then(resolve, reject),
      };
      return builder;
    },
    update(table: unknown) {
      const builder: Record<string, unknown> = {
        set: vi.fn((value: unknown) => {
          updateValues = value as Record<string, unknown>;
          updates.push({ table, values: updateValues });
          return builder;
        }),
        where: vi.fn(() => builder),
        returning: vi.fn(async () => [{
          ...(input.existingMember ?? {}),
          ...(updateValues ?? {}),
          id: input.existingProfile?.id,
          name: "Legacy Member",
          email: "legacy@example.test",
          status: "active",
          subscriptionPlan: "free",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        }]),
      };
      return builder;
    },
    select() {
      const query = {
        from: vi.fn(() => query),
        where: vi.fn(() => query),
        for: vi.fn(() => query),
        limit: vi.fn(async () => input.existingProfile ? [input.existingProfile] : []),
      };
      return query;
    },
    delete() {
      const query = { where: vi.fn(async () => []) };
      return query;
    },
  };
  return { tx, inserts, updates };
}

function useTransaction(input: Parameters<typeof makeTransaction>[0]) {
  const transaction = makeTransaction(input);
  mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));
  return transaction;
}

describe("administrator native member provisioning", () => {
  beforeEach(() => {
    queueSelectResults();
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.generateCredentialSetupToken.mockReset().mockReturnValue({
      token: "one-time-setup-token",
      tokenHash: "hashed-setup-token",
      expiresAt: setupExpiresAt,
    });
  });

  it("creates a native Free account with a one-time setup link and no password material", async () => {
    queueSelectResults([]);
    const transaction = useTransaction({});

    const response = await POST(request({ name: "New Member", email: " New@Example.test " }));
    const body = await response.json();
    const userInsert = transaction.inserts.find(({ table }) => table === users)?.values as Record<string, unknown>;
    const audit = transaction.inserts.find(({ table }) => table === adminAuditLogs)?.values as Record<string, unknown>;

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.member).toMatchObject({ name: "New Member", email: "new@example.test", subscriptionPlan: "free" });
    expect(body.setupUrl).toBe("https://app.example.test/setup-password?token=one-time-setup-token");
    expect(body.setupExpiresAt).toBe(setupExpiresAt.toISOString());
    expect(body).not.toHaveProperty("initialPassword");
    expect(body.member).not.toHaveProperty("passwordHash");
    expect(userInsert).toMatchObject({
      email: "new@example.test",
      passwordHash: null,
      requiresCredentialSetup: true,
      credentialSetupTokenHash: "hashed-setup-token",
      subscriptionPlan: "free",
    });
    expect(audit).toMatchObject({ action: "member.created", adminUsername: "book-admin" });
    expect(JSON.stringify(audit)).not.toMatch(/one-time-setup-token|hashed-setup-token/);
  });

  it("preserves a legacy profile ID and issues a setup link without creating a second profile", async () => {
    const profile = { id: "stable-legacy-id", name: "Legacy Member", email: "legacy@example.test" };
    queueSelectResults([profile]);
    const transaction = useTransaction({
      existingProfile: { id: profile.id, passwordHash: null, requiresCredentialSetup: true },
      existingMember: profile,
    });

    const response = await POST(request({ name: "Different Name", email: "LEGACY@example.test" }));
    const body = await response.json();
    const audit = transaction.inserts.find(({ table }) => table === adminAuditLogs)?.values as Record<string, unknown>;

    expect(response.status).toBe(201);
    expect(body.member.id).toBe("stable-legacy-id");
    expect(body.linkedExistingProfile).toBe(true);
    expect(transaction.inserts.some(({ table }) => table === users)).toBe(false);
    expect(transaction.updates.find(({ table }) => table === users)?.values).toMatchObject({
      passwordHash: null,
      requiresCredentialSetup: true,
      credentialSetupTokenHash: "hashed-setup-token",
    });
    expect(audit).toMatchObject({ action: "member.credential_setup_issued" });
    expect(JSON.stringify(audit)).not.toMatch(/one-time-setup-token|hashed-setup-token/);
  });

  it("refuses to replace credentials for an already active native account", async () => {
    queueSelectResults([{ id: "active-id", name: "Active", email: "active@example.test" }]);
    useTransaction({
      existingProfile: { id: "active-id", passwordHash: "bcrypt-hash", requiresCredentialSetup: false },
    });

    const response = await POST(request({ name: "Active", email: "active@example.test" }));
    expect(response.status).toBe(409);
  });

  it("rejects ambiguous normalized profile matches", async () => {
    queueSelectResults([
      { id: "one", name: "One", email: "user@example.test" },
      { id: "two", name: "Two", email: "User@Example.test" },
    ]);

    const response = await POST(request({ name: "User", email: "user@example.test" }));
    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a cross-origin provisioning request", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request({ name: "Member", email: "member@example.test" }, "https://evil.example.test"));
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("requires administrator authentication", async () => {
    mocks.requireAdminApi.mockResolvedValue({
      admin: null,
      response: NextResponse.json({ error: "Administrator authentication required." }, { status: 401 }),
    });
    const response = await POST(request({ name: "Member", email: "member@example.test" }));
    expect(response.status).toBe(401);
  });

  it("revokes previous sessions when a setup link replaces credentials", async () => {
    queueSelectResults([{ id: "legacy-id", name: "Legacy", email: "legacy@example.test" }]);
    const transaction = useTransaction({
      existingProfile: { id: "legacy-id", passwordHash: null, requiresCredentialSetup: true },
    });
    const deleteSpy = vi.spyOn(transaction.tx, "delete");

    const response = await POST(request({ name: "Legacy", email: "legacy@example.test" }));
    expect(response.status).toBe(201);
    expect(deleteSpy).toHaveBeenCalledWith(memberSessions);
  });
});
