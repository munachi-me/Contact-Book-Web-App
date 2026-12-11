import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn(),
  hashCredentialSetupToken: vi.fn(),
  createMemberSession: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
  isMemberAuthConfigured: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("@/lib/auth", () => ({
  hashPassword: mocks.hashPassword,
  hashCredentialSetupToken: mocks.hashCredentialSetupToken,
}));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));
vi.mock("@/lib/server-config", () => ({ isMemberAuthConfigured: mocks.isMemberAuthConfigured }));
vi.mock("@/lib/member-session", () => ({
  createMemberSession: mocks.createMemberSession,
  toSafeMember: (member: Record<string, unknown>) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
  }),
}));

import { POST } from "@/app/api/auth/setup/route";
import { activityLogs, memberSessions, userPreferences } from "@/db/schema";

function request(body: unknown, origin = "https://app.example.test") {
  return new Request("https://app.example.test/api/auth/setup", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function queueCandidate(row: unknown) {
  mocks.select.mockImplementation(() => {
    const query = {
      from: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => row ? [row] : []),
    };
    return query;
  });
}

function makeTransaction(input: { updateReturns?: boolean } = {}) {
  const inserts: Array<{ table: unknown; values: unknown }> = [];
  let updateValues: Record<string, unknown> | undefined;
  const tx = {
    update() {
      const builder: Record<string, unknown> = {
        set: vi.fn((value: unknown) => {
          updateValues = value as Record<string, unknown>;
          return builder;
        }),
        where: vi.fn(() => builder),
        returning: vi.fn(async () => input.updateReturns === false ? [] : [{
          id: "member-1",
          name: "Member",
          email: "member@example.test",
          ...(updateValues ?? {}),
          sessionVersion: 5,
          status: "active",
          subscriptionPlan: "free",
        }]),
      };
      return builder;
    },
    insert(table: unknown) {
      let values: unknown;
      const builder: Record<string, unknown> = {
        values: vi.fn((value: unknown) => {
          values = value;
          inserts.push({ table, values: value });
          return builder;
        }),
        onConflictDoNothing: vi.fn(() => builder),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(values).then(resolve, reject),
      };
      return builder;
    },
    delete(_table: unknown) {
      return { where: vi.fn(async () => [{ table: _table }]) };
    },
  };
  return { tx, inserts };
}

describe("one-time credential setup", () => {
  beforeEach(() => {
    queueCandidate({ id: "member-1" });
    mocks.transaction.mockReset();
    mocks.hashPassword.mockReset().mockResolvedValue("bcrypt-new-hash");
    mocks.hashCredentialSetupToken.mockReset().mockReturnValue("hashed-token");
    mocks.createMemberSession.mockReset().mockResolvedValue({ sessionId: "session-1", expiresAt: new Date() });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
  });

  it("sets the member password, consumes the token, revokes old sessions, and signs in", async () => {
    const transaction = makeTransaction();
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));
    const deleteSpy = vi.spyOn(transaction.tx, "delete");

    const response = await POST(request({ token: "one-time-setup-token-value", password: "new-long-password" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.hashCredentialSetupToken).toHaveBeenCalledWith("one-time-setup-token-value");
    expect(mocks.hashPassword).toHaveBeenCalledWith("new-long-password");
    expect(deleteSpy).toHaveBeenCalledWith(memberSessions);
    expect(transaction.inserts.some(({ table }) => table === userPreferences)).toBe(true);
    expect(transaction.inserts.some(({ table }) => table === activityLogs)).toBe(true);
    expect(mocks.createMemberSession).toHaveBeenCalledWith("member-1", 5, expect.any(Request));
    expect(body.user).toMatchObject({ id: "member-1", email: "member@example.test" });
    expect(body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects an invalid or expired setup token before hashing the password", async () => {
    queueCandidate(null);
    const response = await POST(request({ token: "expired-setup-token-value", password: "new-long-password" }));
    expect(response.status).toBe(400);
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("rejects a token consumed by a concurrent request", async () => {
    const transaction = makeTransaction({ updateReturns: false });
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));

    const response = await POST(request({ token: "one-time-setup-token-value", password: "new-long-password" }));
    expect(response.status).toBe(400);
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("rejects weak passwords", async () => {
    const response = await POST(request({ token: "one-time-setup-token-value", password: "short" }));
    expect(response.status).toBe(422);
    expect(mocks.hashPassword).not.toHaveBeenCalled();
  });

  it("rejects cross-origin setup", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request({ token: "one-time-setup-token-value", password: "new-long-password" }, "https://evil.example.test"));
    expect(response.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });
});
