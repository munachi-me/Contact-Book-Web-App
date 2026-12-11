import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn(),
  createMemberSession: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
  isMemberAuthConfigured: vi.fn(),
  isRegistrationOpen: vi.fn(),
  getDefaultPlanId: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("@/lib/auth", () => ({ hashPassword: mocks.hashPassword }));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));
vi.mock("@/lib/server-config", () => ({ isMemberAuthConfigured: mocks.isMemberAuthConfigured }));
vi.mock("@/lib/subscriptions/plan-service", () => ({ isRegistrationOpen: mocks.isRegistrationOpen, getDefaultPlanId: mocks.getDefaultPlanId }));
vi.mock("@/lib/member-session", () => ({
  createMemberSession: mocks.createMemberSession,
  toSafeMember: (member: Record<string, unknown>) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
    createdAt: member.createdAt,
  }),
}));

import { POST } from "@/app/api/auth/register/route";
import { activityLogs, userPreferences, users } from "@/db/schema";

function request(body: unknown, origin = "https://app.example.test") {
  return new Request("https://app.example.test/api/auth/register", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function queueExisting(rows: unknown[]) {
  mocks.select.mockImplementation(() => {
    const query = {
      from: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => rows),
    };
    return query;
  });
}

function makeTransaction() {
  const inserts: Array<{ table: unknown; values: unknown }> = [];
  let userValues: Record<string, unknown> | undefined;
  const tx = {
    insert(table: unknown) {
      let values: unknown;
      const builder: Record<string, unknown> = {
        values: vi.fn((value: unknown) => {
          values = value;
          inserts.push({ table, values: value });
          if (table === users && !Array.isArray(value)) userValues = value as Record<string, unknown>;
          return builder;
        }),
        onConflictDoNothing: vi.fn(() => builder),
        returning: vi.fn(async () => [{
          ...(userValues ?? {}),
          id: "generated-member-id",
          status: "active",
          subscriptionPlan: "free",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        }]),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(values).then(resolve, reject),
      };
      return builder;
    },
  };
  return { tx, inserts };
}

describe("native member registration", () => {
  beforeEach(() => {
    queueExisting([]);
    mocks.transaction.mockReset();
    mocks.hashPassword.mockReset().mockResolvedValue("bcrypt-password-hash");
    mocks.createMemberSession.mockReset().mockResolvedValue({ sessionId: "session-id", expiresAt: new Date() });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
    mocks.isRegistrationOpen.mockReset().mockResolvedValue(true);
    mocks.getDefaultPlanId.mockReset().mockResolvedValue("free");
  });

  it("creates a Free account, stores only a password hash, and starts a session", async () => {
    const transaction = makeTransaction();
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));

    const response = await POST(request({ name: " New Member ", email: " New@Example.test ", password: "long-enough-password" }));
    const body = await response.json();
    const created = transaction.inserts.find(({ table }) => table === users)?.values as Record<string, unknown>;

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.hashPassword).toHaveBeenCalledWith("long-enough-password");
    expect(created).toMatchObject({
      name: "New Member",
      email: "new@example.test",
      passwordHash: "bcrypt-password-hash",
      requiresCredentialSetup: false,
      sessionVersion: 0,
      status: "active",
      subscriptionPlan: "free",
    });
    expect(created).not.toHaveProperty("password");
    expect(body.user).toMatchObject({ name: "New Member", email: "new@example.test", subscriptionPlan: "free" });
    expect(body.user).not.toHaveProperty("passwordHash");
    expect(transaction.inserts.some(({ table }) => table === userPreferences)).toBe(true);
    expect(transaction.inserts.some(({ table }) => table === activityLogs)).toBe(true);
    expect(mocks.createMemberSession).toHaveBeenCalledWith("generated-member-id", 0, expect.any(Request));
  });

  it("assigns the configured default plan", async () => {
    mocks.getDefaultPlanId.mockResolvedValue("plus");
    const transaction = makeTransaction();
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));

    const response = await POST(request({ name: "New Member", email: "plan@example.test", password: "long-enough-password" }));
    const created = transaction.inserts.find(({ table }) => table === users)?.values as Record<string, unknown>;

    expect(response.status).toBe(201);
    expect(created.subscriptionPlan).toBe("plus");
  });

  it("blocks registration when the platform closes it", async () => {
    mocks.isRegistrationOpen.mockResolvedValue(false);
    const response = await POST(request({ name: "Member", email: "closed@example.test", password: "long-enough-password" }));
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a duplicate normalized email", async () => {
    queueExisting([{ id: "existing" }]);
    const response = await POST(request({ name: "Member", email: "member@example.test", password: "long-enough-password" }));
    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.hashPassword).not.toHaveBeenCalled();
  });

  it("maps a unique-constraint race to a duplicate-account response", async () => {
    mocks.transaction.mockRejectedValue(new Error("duplicate key value violates unique constraint"));
    const response = await POST(request({ name: "Member", email: "member@example.test", password: "long-enough-password" }));
    expect(response.status).toBe(409);
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("rejects weak passwords", async () => {
    const response = await POST(request({ name: "Member", email: "member@example.test", password: "short" }));
    expect(response.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects cross-origin registration", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request({ name: "Member", email: "member@example.test", password: "long-enough-password" }, "https://evil.example.test"));
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects oversized registration bodies", async () => {
    const response = await POST(request({
      name: "Member",
      email: "member@example.test",
      password: "long-enough-password",
      padding: "x".repeat(17 * 1024),
    }));
    expect(response.status).toBe(413);
  });
});
