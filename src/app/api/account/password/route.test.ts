import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  requireMemberApi: vi.fn(),
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(),
  createMemberSession: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { transaction: mocks.transaction } }));
vi.mock("@/lib/member-session", () => ({
  requireMemberApi: mocks.requireMemberApi,
  createMemberSession: mocks.createMemberSession,
}));
vi.mock("@/lib/auth", () => ({
  verifyPassword: mocks.verifyPassword,
  hashPassword: mocks.hashPassword,
}));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));

import { POST } from "@/app/api/account/password/route";
import { activityLogs, memberSessions } from "@/db/schema";

function request(body: unknown, origin = "https://app.example.test") {
  return new Request("https://app.example.test/api/account/password", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeTransaction() {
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
        returning: vi.fn(async () => [{
          id: "member-1",
          ...(updateValues ?? {}),
          sessionVersion: 6,
        }]),
      };
      return builder;
    },
    delete(_table: unknown) {
      return { where: vi.fn(async () => [{ table: _table }]) };
    },
    insert(table: unknown) {
      let values: unknown;
      const builder: Record<string, unknown> = {
        values: vi.fn((value: unknown) => {
          values = value;
          inserts.push({ table, values: value });
          return builder;
        }),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(values).then(resolve, reject),
      };
      return builder;
    },
  };
  return { tx, inserts };
}

describe("member password change", () => {
  beforeEach(() => {
    mocks.requireMemberApi.mockReset().mockResolvedValue({
      member: { id: "member-1", passwordHash: "$2b$12$current-hash" },
      sessionId: "session-1",
      sessionVersion: 4,
    });
    mocks.verifyPassword.mockReset().mockResolvedValue(true);
    mocks.hashPassword.mockReset().mockResolvedValue("bcrypt-new-hash");
    mocks.createMemberSession.mockReset().mockResolvedValue({ sessionId: "session-2", expiresAt: new Date() });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.transaction.mockReset();
  });

  it("verifies the current password, replaces the hash, revokes other sessions, and reissues a session", async () => {
    const transaction = makeTransaction();
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));
    const deleteSpy = vi.spyOn(transaction.tx, "delete");

    const response = await POST(request({ currentPassword: "current-password", newPassword: "new-long-password" }));

    expect(response.status).toBe(200);
    expect(mocks.verifyPassword).toHaveBeenCalledWith("current-password", "$2b$12$current-hash");
    expect(mocks.hashPassword).toHaveBeenCalledWith("new-long-password");
    expect(transaction.inserts.some(({ table }) => table === activityLogs)).toBe(true);
    expect(deleteSpy).toHaveBeenCalledWith(memberSessions);
    expect(mocks.createMemberSession).toHaveBeenCalledWith("member-1", 6, expect.any(Request));
  });

  it("rejects an incorrect current password without changing anything", async () => {
    mocks.verifyPassword.mockResolvedValue(false);
    const response = await POST(request({ currentPassword: "wrong-password", newPassword: "new-long-password" }));

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("rejects accounts without a native password", async () => {
    mocks.requireMemberApi.mockResolvedValue({ member: { id: "member-1", passwordHash: null }, sessionId: "session-1", sessionVersion: 0 });
    const response = await POST(request({ currentPassword: "current-password", newPassword: "new-long-password" }));
    expect(response.status).toBe(400);
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
  });

  it("rejects a weak new password", async () => {
    const response = await POST(request({ currentPassword: "current-password", newPassword: "short" }));
    expect(response.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects cross-origin password changes", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request({ currentPassword: "current-password", newPassword: "new-long-password" }, "https://evil.example.test"));
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
