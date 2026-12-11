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
  getMemberSessionSecret: () => "x".repeat(32),
}));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { hashSessionToken, MEMBER_SESSION_COOKIE, signMemberSessionToken } from "@/lib/auth";
import { getCurrentMember, toSafeMember } from "@/lib/member-session";

const now = new Date();
const activeMember = {
  id: "member-1",
  name: "Member",
  email: "member@example.test",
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
    get: vi.fn((name: string) => name === MEMBER_SESSION_COOKIE && value ? { name, value } : undefined),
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
  return signMemberSessionToken({ userId: activeMember.id, sessionId: "session-1", sessionVersion });
}

describe("native member session resolution", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    mocks.select.mockReset();
    mocks.update.mockReset().mockReturnValue({
      set: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    });
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
    setCookie();
  });

  it("returns the member for a signed JWT whose session row and version match", async () => {
    const token = await tokenFor();
    setCookie(token);
    queueSessionRows([{ member: activeMember, sessionId: "session-1" }]);

    const access = await getCurrentMember();

    expect(access).toMatchObject({
      member: { id: "member-1", email: "member@example.test" },
      sessionId: "session-1",
      sessionVersion: 2,
    });
  });

  it("ignores an absent member cookie even when another app cookie is present", async () => {
    mocks.cookies.mockResolvedValue({
      get: vi.fn((name: string) => name === "contact_book_admin" ? { name, value: "admin-cookie" } : undefined),
      set: vi.fn(),
    });

    const access = await getCurrentMember();

    expect(access).toBeNull();
    expect(mocks.select).not.toHaveBeenCalled();
    expect((await mocks.cookies()).get).toHaveBeenCalledWith(MEMBER_SESSION_COOKIE);
  });

  it("rejects an invalid or tampered JWT before querying the database", async () => {
    setCookie("not-a-valid-jwt");
    const access = await getCurrentMember();

    expect(access).toBeNull();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("rejects a JWT when the database session row is missing or revoked", async () => {
    setCookie(await tokenFor());
    queueSessionRows([]);

    expect(await getCurrentMember()).toBeNull();
  });

  it("rejects a suspended member", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ member: { ...activeMember, status: "suspended" }, sessionId: "session-1" }]);

    expect(await getCurrentMember()).toBeNull();
  });

  it("rejects an account that has not completed credential setup", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ member: { ...activeMember, requiresCredentialSetup: true }, sessionId: "session-1" }]);

    expect(await getCurrentMember()).toBeNull();
  });

  it("rejects an account without a password hash", async () => {
    setCookie(await tokenFor());
    queueSessionRows([{ member: { ...activeMember, passwordHash: null }, sessionId: "session-1" }]);

    expect(await getCurrentMember()).toBeNull();
  });

  it("rejects a JWT after the session version changes", async () => {
    setCookie(await tokenFor(1));
    queueSessionRows([{ member: { ...activeMember, sessionVersion: 2 }, sessionId: "session-1" }]);

    expect(await getCurrentMember()).toBeNull();
  });

  it("does not expose password or setup material in safe member responses", () => {
    const safe = toSafeMember(activeMember);
    expect(safe).not.toHaveProperty("passwordHash");
    expect(safe).not.toHaveProperty("credentialSetupTokenHash");
    expect(safe).not.toHaveProperty("sessionVersion");
    expect(safe).toMatchObject({ id: "member-1", email: "member@example.test" });
  });

  it("hashes the same session token deterministically", async () => {
    const token = await tokenFor();
    expect(hashSessionToken(token)).toHaveLength(64);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });
});
