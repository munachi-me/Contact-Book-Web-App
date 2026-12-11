import "server-only";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { assertDatabaseConfigured, db } from "@/db";
import { deletedMemberAuthUsers, memberAuthIdentities, userPreferences, users } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { isMemberAuthConfigured } from "@/lib/server-config";
import { normalizeMemberEmail, resolveMemberEmailMatch } from "@/lib/member-identity-policy";

export type MemberRecord = typeof users.$inferSelect;
export type MemberAccess = { member: MemberRecord; sessionId: string; authUserId: string };

export class MemberAuthUnavailableError extends Error {
  constructor() {
    super("Member authentication is temporarily unavailable.");
    this.name = "MemberAuthUnavailableError";
  }
}

async function mirrorMember(user: { id: string; name?: string | null; email: string; emailVerified?: boolean }) {
  const authUserId = user.id.trim();
  const email = normalizeMemberEmail(user.email);
  if (!authUserId || !email) return null;

  const [tombstone] = await db.select({ authUserId: deletedMemberAuthUsers.authUserId })
    .from(deletedMemberAuthUsers).where(eq(deletedMemberAuthUsers.authUserId, authUserId)).limit(1);
  if (tombstone) return null;

  let [identity] = await db.select().from(memberAuthIdentities)
    .where(eq(memberAuthIdentities.authUserId, authUserId)).limit(1);
  let [member] = identity
    ? await db.select().from(users).where(eq(users.id, identity.userId)).limit(1)
    : [undefined];

  if (!identity) {
    // An unverified email address is not proof that a Neon account owns an
    // existing Contact Book profile. Legacy members must be explicitly linked
    // by an administrator rather than claimed on first sign-in.
    const matchingProfiles = await db.select({ id: users.id }).from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`).limit(2);
    if (resolveMemberEmailMatch(matchingProfiles).status !== "none") return null;
  }

  if (!member) {
    // A local profile may predate Neon Auth and must keep its ID; otherwise a
    // new profile may safely use the Neon ID unless that text ID is occupied.
    const [idCollision] = await db.select({ id: users.id }).from(users).where(eq(users.id, authUserId)).limit(1);
    const memberId = idCollision ? randomUUID() : authUserId;
    const displayName = user.name?.trim() || email.split("@")[0] || "Member";
    await db.insert(users).values({
      id: memberId,
      name: displayName.slice(0, 120),
      email,
      emailVerified: Boolean(user.emailVerified),
      status: "active",
    }).onConflictDoNothing();
    [member] = await db.select().from(users).where(eq(users.id, memberId)).limit(1);
  }
  if (!member) return null;

  if (!identity) {
    // Mapping is idempotent under concurrent first requests. If the email is
    // already tied to a different Neon identity, do not merge either account.
    await db.insert(memberAuthIdentities).values({ authUserId, userId: member.id }).onConflictDoNothing();
    [identity] = await db.select().from(memberAuthIdentities)
      .where(eq(memberAuthIdentities.authUserId, authUserId)).limit(1);
  }
  if (!identity || identity.userId !== member.id) return null;

  const [identityForMember] = await db.select({ authUserId: memberAuthIdentities.authUserId })
    .from(memberAuthIdentities).where(eq(memberAuthIdentities.userId, member.id)).limit(1);
  if (identityForMember?.authUserId !== authUserId) return null;

  const memberId = member.id;
  const nextName = user.name?.trim().slice(0, 120) || member.name;
  const nextEmailVerified = Boolean(user.emailVerified);
  if (member.name !== nextName || member.email !== email || member.emailVerified !== nextEmailVerified) {
    try {
      if (member.email !== email) {
        const matchingProfiles = await db.select({ id: users.id }).from(users)
          .where(sql`lower(trim(${users.email})) = ${email}`).limit(2);
        if (matchingProfiles.some((profile) => profile.id !== memberId)) {
          throw new Error("Managed Auth email conflicts with another Contact Book profile.");
        }
      }
      await db.update(users).set({
        name: nextName,
        email,
        emailVerified: nextEmailVerified,
        updatedAt: new Date(),
      }).where(eq(users.id, memberId));
    } catch {
      // Do not log provider profile values. A conflicting local email or a DB
      // failure should fail closed instead of silently exposing stale identity.
      throw new MemberAuthUnavailableError();
    }
    [member] = await db.select().from(users).where(eq(users.id, memberId)).limit(1);
  }

  await db.insert(userPreferences).values({ userId: member.id }).onConflictDoNothing();
  if (!member || member.status !== "active") return null;

  const activeCutoff = new Date(Date.now() - 5 * 60 * 1000);
  if (!member.lastActiveAt || member.lastActiveAt < activeCutoff) {
    await db.update(users).set({ lastActiveAt: new Date() }).where(and(
      eq(users.id, member.id),
      or(lt(users.lastActiveAt, activeCutoff), isNull(users.lastActiveAt)),
    ));
    [member] = await db.select().from(users).where(eq(users.id, member.id)).limit(1);
  }
  return member ?? null;
}

export async function getCurrentMember(): Promise<MemberAccess | null> {
  if (process.env.QA_MEMBER_BYPASS === "1") {
    const [qaMember] = await db.select().from(users).where(eq(users.id, "seed-member-1")).limit(1);
    if (qaMember) return { member: qaMember, sessionId: "qa", authUserId: "qa" };
  }
  if (!isMemberAuthConfigured()) return null;
  assertDatabaseConfigured();

  const result = await getMemberAuth().getSession();
  if (result.error) throw new MemberAuthUnavailableError();
  const session = result.data?.session;
  const authUser = result.data?.user;
  if (!session || !authUser) return null;

  const member = await mirrorMember({
    id: authUser.id,
    name: authUser.name,
    email: authUser.email,
    emailVerified: authUser.emailVerified,
  });
  if (!member) return null;
  return { member, sessionId: session.id, authUserId: authUser.id };
}

export async function requireMember() {
  const current = await getCurrentMember();
  if (!current) redirect("/login?next=%2Fdashboard");
  return current.member;
}

export async function requireMemberApi() {
  try {
    const current = await getCurrentMember();
    if (!current) return { member: null, sessionId: null, authUserId: null, error: "Sign in to continue.", status: 401 } as const;
    return { member: current.member, sessionId: current.sessionId, authUserId: current.authUserId, error: null, status: 200 } as const;
  } catch {
    return { member: null, sessionId: null, authUserId: null, error: "Contact Book is temporarily unavailable. Please try again.", status: 503 } as const;
  }
}
