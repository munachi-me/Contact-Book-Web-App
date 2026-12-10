import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  assertDatabaseConfigured: vi.fn(),
  isMemberAuthConfigured: vi.fn(),
  getMemberAuth: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  db: { select: mocks.select, insert: mocks.insert, update: mocks.update },
  assertDatabaseConfigured: mocks.assertDatabaseConfigured,
}));
vi.mock("@/lib/server-config", () => ({ isMemberAuthConfigured: mocks.isMemberAuthConfigured }));
vi.mock("@/lib/auth", () => ({ getMemberAuth: mocks.getMemberAuth }));

import { getCurrentMember } from "@/lib/member-session";
import { deletedMemberAuthUsers, memberAuthIdentities, userPreferences, users } from "@/db/schema";

const authUser = { id: "neon-auth-user-id", name: "Member", email: "member@example.test", emailVerified: false };
const activeMember = {
  id: "stable-local-profile-id",
  name: "Member",
  email: "member@example.test",
  emailVerified: false,
  avatarKey: null,
  createdAt: new Date("2024-01-01T00:00:00.000Z"),
  updatedAt: new Date("2025-01-01T00:00:00.000Z"),
  status: "active",
  timezone: "UTC",
  lastActiveAt: new Date(Date.now() - 60_000),
};

function queueRowsByTable(rows: Array<[unknown, unknown[]]>) {
  const queues = new Map<unknown, unknown[]>();
  for (const [table, result] of rows) {
    const queue = queues.get(table) ?? [];
    queue.push(result);
    queues.set(table, queue);
  }
  mocks.select.mockImplementation(() => {
    let table: unknown;
    const query = {
      from: vi.fn((value: unknown) => { table = value; return query; }),
      where: vi.fn(() => query),
      limit: vi.fn(async () => queues.get(table)?.shift() ?? []),
    };
    return query;
  });
}

function queueEmptyMappedIdentityRows(overrides: { identityRows?: unknown[][]; userRows?: unknown[][]; tombstoneRows?: unknown[][] } = {}) {
  const tombstoneRows = overrides.tombstoneRows ?? [[]];
  const identityRows = overrides.identityRows ?? [[], []];
  const userRows = overrides.userRows ?? [];
  queueRowsByTable([
    ...tombstoneRows.map((rows) => [deletedMemberAuthUsers, rows] as [unknown, unknown[]]),
    ...identityRows.map((rows) => [memberAuthIdentities, rows] as [unknown, unknown[]]),
    ...userRows.map((rows) => [users, rows] as [unknown, unknown[]]),
  ]);
}

function configureMappedMember(member = activeMember, identity = { authUserId: authUser.id, userId: member.id }) {
  queueRowsByTable([
    [deletedMemberAuthUsers, []],
    [memberAuthIdentities, [identity]],
    [users, [member]],
    [memberAuthIdentities, [identity]],
  ]);
}

function configureInsertCapture() {
  const inserted: Array<{ table: unknown; values: unknown }> = [];
  mocks.insert.mockImplementation((table: unknown) => {
    let value: unknown;
    const builder: Record<string, unknown> = {
      values: vi.fn((nextValue: unknown) => {
        value = nextValue;
        inserted.push({ table, values: nextValue });
        return builder;
      }),
      onConflictDoNothing: vi.fn(() => builder),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(value).then(resolve, reject),
    };
    return builder;
  });
  return inserted;
}

describe("Managed Auth to local member mapping", () => {
  beforeEach(() => {
    mocks.assertDatabaseConfigured.mockReset();
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
    mocks.update.mockReset();
    configureInsertCapture();
    mocks.getMemberAuth.mockReset().mockReturnValue({
      getSession: vi.fn().mockResolvedValue({
        data: { session: { id: "session-123" }, user: authUser },
        error: null,
      }),
    });
  });

  it("returns the existing stable local profile ID for a mapped Neon identity", async () => {
    configureMappedMember();
    const access = await getCurrentMember();

    expect(access).toMatchObject({
      member: { id: "stable-local-profile-id", email: "member@example.test" },
      sessionId: "session-123",
      authUserId: "neon-auth-user-id",
    });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).toHaveBeenCalledWith(userPreferences);
  });

  it("refuses to auto-link an unmapped Neon user to a legacy profile by email", async () => {
    queueRowsByTable([
      [deletedMemberAuthUsers, []],
      [memberAuthIdentities, []],
      [users, [{ id: "stable-legacy-profile-id" }]],
    ]);
    const access = await getCurrentMember();

    expect(access).toBeNull();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("uses a fresh local UUID if a new Neon ID collides with an existing local profile ID", async () => {
    const inserted = configureInsertCapture();
    let userQueryCount = 0;
    let identityQueryCount = 0;
    mocks.select.mockImplementation(() => {
      let table: unknown;
      const query = {
        from: vi.fn((value: unknown) => { table = value; return query; }),
        where: vi.fn(() => query),
        limit: vi.fn(async () => {
          if (table === deletedMemberAuthUsers) return [];
          if (table === memberAuthIdentities) {
            identityQueryCount += 1;
            if (identityQueryCount === 1) return [];
            const profile = inserted.find((row) => row.table === users)?.values as Record<string, unknown> | undefined;
            const mapping = { authUserId: authUser.id, userId: profile?.id as string };
            return [mapping];
          }
          if (table === users) {
            userQueryCount += 1;
            if (userQueryCount === 1) return [];
            if (userQueryCount === 2) return [{ id: authUser.id }];
            const profile = inserted.find((row) => row.table === users)?.values as Record<string, unknown> | undefined;
            return [{ ...activeMember, ...profile, lastActiveAt: new Date(Date.now() - 60_000) }];
          }
          return [];
        }),
      };
      return query;
    });

    const access = await getCurrentMember();
    const profile = inserted.find((row) => row.table === users)?.values as Record<string, unknown>;
    const mapping = inserted.find((row) => row.table === memberAuthIdentities)?.values;

    expect(access?.member.id).toBe(profile.id);
    expect(profile.id).not.toBe(authUser.id);
    expect(profile.id).toEqual(expect.stringMatching(/^[0-9a-f-]{36}$/i));
    expect(mapping).toEqual({ authUserId: authUser.id, userId: profile.id });
  });

  it("refuses authentication for a tombstoned Neon identity before looking up a profile", async () => {
    queueEmptyMappedIdentityRows({ tombstoneRows: [[{ authUserId: authUser.id }]] });
    const access = await getCurrentMember();

    expect(access).toBeNull();
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("does not return a local profile if the reverse identity mapping belongs to another Neon user", async () => {
    const forward = { authUserId: authUser.id, userId: activeMember.id };
    const reverse = { authUserId: "different-neon-user-id", userId: activeMember.id };
    queueRowsByTable([
      [deletedMemberAuthUsers, []],
      [memberAuthIdentities, [forward]],
      [users, [activeMember]],
      [memberAuthIdentities, [reverse]],
    ]);
    const access = await getCurrentMember();

    expect(access).toBeNull();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
