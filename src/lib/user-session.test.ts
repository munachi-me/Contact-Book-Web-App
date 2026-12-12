import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  update: vi.fn(),
  cookies: vi.fn(),
  isMemberAuthConfigured: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  db: { select: mocks.select, update: mocks.update },
  assertDatabaseConfigured: vi.fn(),
}));
vi.mock("@/lib/server-config", () => ({
  isMemberAuthConfigured: mocks.isMemberAuthConfigured,
  getUserSessionSecret: () => "x".repeat(32),
}));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { hashSessionToken, USER_SESSION_COOKIE, signUserSessionToken } from "@/lib/auth";
import { getCurrentUser, toSafeMember } from "@/lib/user-session";

const now = new Date();
const activeMember = {
  id: "user-1",
  name: "User",
  email: "user@example.test",
  emailVerified: false,
  passwordHash: "$2b$12$hash",
  requiresCredentialSetup: false,
  credentialSetupTokenHash: null,
  credentialSetupExpiresAt: null,
  sessionVersion: 2,
  avatarKey: null,
  createdAt: new Date("2024-01-01T00:00:00.000Z"),
  updatedAt: new Date("2024-01-01T00:00:00.000Z"),
  status: "active" as const,
  subscriptionPlan: "free" as const,
  timezone: "UTC",
  lastActiveAt: new Date(now.getTime() - 60_000),
};

function setCookie(value?: string) {
  mocks.cookies.mockResolvedValue({
    get: vi.fn((name: string) => name === USER_SESSION_COOKIE && value ? { name, value } : undefined),
    set: vi.fn(),
  });
}

function queueSessionRows(rows: unknown[]) {
  mocks.select.mockImplementation(() => {
    const query = {
      from: vi.fn(() => query),
      innerJoin: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => rows),
    };
    return query;
  });
}

async function tokenFor(sessionVersion = 2) {
  return signUserSessionToken({ userId: activeMember.id, sessionId: "session-1", sessionVersion });
}

describe("native user session resolution", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    mocks.select.mockReset();
    mocks.update.mockReset().mockReturnValue({
      set: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    });
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
    setCookie();
  });

  it("returns the user for a signed JWT whose session row and version match", async () => {
    const token = await tokenFor();
    setCookie(token);
    queueSessionRows([{ user: activeMember, sessionId: "session-1" }]);

    const access = await getCurrentUser();

    expect(access).toMatchObject({
      user: { id: "user-1", email: "user@example.test" },
      sessionId: "session-1",
      sessionVersion: 2,
    });
  });

  it("ignores an absent user cookie even when another app cookie is present", async () => {
    mocks.cookies.mockResolvedValue({
      get: vi.fn((name: string) => name === "contact_book_admin" ? { name, value: "admin-cookie" } : undefined),
      set: vi.fn(),
    });

    const access = await getCurrentUser();

    expect(access).toBeNull();
    expect(mocks.select).not.toHaveBeenCalled();
    expect((await mocks.cookies()).get).toHaveBeenCalledWith(USER_SESSION_COOKIE);
  });

  it("rejects an invalid or tampered JWT before querying the database", async () => {
    setCookie("not-a-valid-jwt");
    const access = await getCurrentUser();

    expect(access).toBeNull();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("rejects a JWT when the database session row is missing or revoked", async () => {
    setCookie(await tokenFor());
    queueSessionRows([]);

    expect(await getCurrentUser()).toBeNull();
  });

  it("rejects a suspended user", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ user: { ...activeMember, status: "suspended" }, sessionId: "session-1" }]);

    expect(await getCurrentUser()).toBeNull();
  });

  it("rejects an account that has not completed credential setup", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ user: { ...activeMember, requiresCredentialSetup: true }, sessionId: "session-1" }]);

    expect(await getCurrentUser()).toBeNull();
  });

  it("rejects an account without a password hash", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ user: { ...activeMember, passwordHash: null }, sessionId: "session-1" }]);

    expect(await getCurrentUser()).toBeNull();
  });

  it("rejects a JWT after the session version changes", async () => {
    setCookie(await tokenFor(1));
    queueSessionRows([{ user: { ...activeMember, sessionVersion: 2 }, sessionId: "session-1" }]);

    expect(await getCurrentUser()).toBeNull();
  });

  it("does not expose password or setup material in safe user responses", () => {
    const safe = toSafeMember(activeMember);
    expect(safe).not.toHaveProperty("passwordHash");
    expect(safe).not.toHaveProperty("credentialSetupTokenHash");
    expect(safe).not.toHaveProperty("sessionVersion");
    expect(safe).toMatchObject({ id: "user-1", email: "user@example.test" });
  });

  it("hashes the same session token deterministically", async () => {
    const token = await tokenFor();
    expect(hashSessionToken(token)).toHaveLength(64);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });
});
