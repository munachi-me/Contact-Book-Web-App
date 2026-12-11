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
vi.mock("@/lib/auth", () => ({ generateCredentialSetupToken: mocks.generateCredentialSetupToken }));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));
vi.mock("@/lib/server-config", () => ({ getAppOrigin: () => "https://app.example.test" }));

import { POST } from "@/app/api/admin/members/[memberId]/reset-password/route";
import { adminAuditLogs, memberSessions } from "@/db/schema";

const expiresAt = new Date("2026-01-02T00:00:00.000Z");

function request(origin = "https://app.example.test") {
  return new NextRequest("https://app.example.test/api/admin/members/member-1/reset-password", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: "{}",
  });
}

function params(memberId = "member-1") {
  return { params: Promise.resolve({ memberId }) };
}

function queueMember(row: unknown) {
  mocks.select.mockImplementation(() => {
    const query = {
      from: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => row ? [row] : []),
    };
    return query;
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
        returning: vi.fn(async () => [{ id: "member-1", ...(updateValues ?? {}) }]),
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

describe("administrator credential reset", () => {
  beforeEach(() => {
    queueMember({ id: "member-1", email: "member@example.test", passwordHash: "$2b$12$hash" });
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.generateCredentialSetupToken.mockReset().mockReturnValue({
      token: "one-time-token",
      tokenHash: "hashed-token",
      expiresAt,
    });
  });

  it("issues a one-time setup link, clears the old password, and revokes sessions", async () => {
    const transaction = makeTransaction();
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transaction.tx) => unknown) => callback(transaction.tx));
    const deleteSpy = vi.spyOn(transaction.tx, "delete");

    const response = await POST(request(), params());
    const body = await response.json();
    const audit = transaction.inserts.find(({ table }) => table === adminAuditLogs)?.values as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.setupUrl).toBe("https://app.example.test/setup-password?token=one-time-token");
    expect(body.setupExpiresAt).toBe(expiresAt.toISOString());
    expect(body).not.toHaveProperty("password");
    expect(deleteSpy).toHaveBeenCalledWith(memberSessions);
    expect(audit).toMatchObject({ action: "member.credential_setup_issued", adminUsername: "book-admin" });
    expect(JSON.stringify(audit)).not.toMatch(/one-time-token|hashed-token/);
  });

  it("returns 404 for an unknown member", async () => {
    queueMember(null);
    const response = await POST(request(), params("missing"));
    expect(response.status).toBe(404);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("requires administrator authentication", async () => {
    mocks.requireAdminApi.mockResolvedValue({
      admin: null,
      response: NextResponse.json({ error: "Administrator authentication required." }, { status: 401 }),
    });
    const response = await POST(request(), params());
    expect(response.status).toBe(401);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("rejects cross-origin resets", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request("https://evil.example.test"), params());
    expect(response.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });
});
