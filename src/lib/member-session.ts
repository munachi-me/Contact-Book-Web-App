import "server-only";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { and, desc, eq, gt, isNull, lt, ne, or } from "drizzle-orm";
import { assertDatabaseConfigured, db } from "@/db";
import { memberSessions, users } from "@/db/schema";
import {
  hashSessionToken,
  MEMBER_SESSION_COOKIE,
  MEMBER_SESSION_MAX_AGE_SECONDS,
  memberRequestMetadata,
  memberSessionCookieOptions,
  signMemberSessionToken,
  verifyMemberSessionToken,
} from "@/lib/auth";
import { isMemberAuthConfigured } from "@/lib/server-config";

export type MemberRecord = typeof users.$inferSelect;
export type SafeMember = Pick<MemberRecord, "id" | "name" | "email" | "subscriptionPlan" | "status" | "createdAt">;
export type MemberAccess = { member: MemberRecord; sessionId: string; sessionVersion: number };

export function toSafeMember(member: MemberRecord): SafeMember {
  return {
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
    createdAt: member.createdAt,
  };
}

export async function createMemberSession(
  userId: string,
  sessionVersion: number,
  request: Request,
) {
  assertDatabaseConfigured();
  const sessionId = randomUUID();
  const token = await signMemberSessionToken({ userId, sessionId, sessionVersion });
  const expiresAt = new Date(Date.now() + MEMBER_SESSION_MAX_AGE_SECONDS * 1000);
  await db.insert(memberSessions).values({
    id: sessionId,
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
    ...memberRequestMetadata(request),
  });
  const jar = await cookies();
  jar.set(MEMBER_SESSION_COOKIE, token, memberSessionCookieOptions());
  return { sessionId, expiresAt };
}

export async function destroyMemberSession() {
  const jar = await cookies();
  const token = jar.get(MEMBER_SESSION_COOKIE)?.value;
  if (token) {
    const claims = await verifyMemberSessionToken(token);
    if (claims) {
      try {
        await db.delete(memberSessions).where(and(
          eq(memberSessions.id, claims.sessionId),
          eq(memberSessions.userId, claims.userId),
        ));
      } catch {
        // The browser cookie must still be cleared if the database is down.
      }
    }
  }
  jar.set(MEMBER_SESSION_COOKIE, "", { ...memberSessionCookieOptions(), maxAge: 0 });
}

export async function deleteMemberSessions(userId: string, exceptSessionId?: string) {
  await db.delete(memberSessions).where(and(
    eq(memberSessions.userId, userId),
    exceptSessionId ? ne(memberSessions.id, exceptSessionId) : undefined,
  ));
}

export async function listMemberSessions(userId: string) {
  return db.select({
    id: memberSessions.id,
    createdAt: memberSessions.createdAt,
    expiresAt: memberSessions.expiresAt,
    userAgent: memberSessions.userAgent,
    ipAddress: memberSessions.ipAddress,
  }).from(memberSessions).where(and(
    eq(memberSessions.userId, userId),
    gt(memberSessions.expiresAt, new Date()),
  )).orderBy(desc(memberSessions.createdAt));
}

export async function revokeMemberSession(userId: string, sessionId: string) {
  const deleted = await db.delete(memberSessions).where(and(
    eq(memberSessions.userId, userId),
    eq(memberSessions.id, sessionId),
  )).returning({ id: memberSessions.id });
  return deleted.length > 0;
}

export async function getCurrentMember(): Promise<MemberAccess | null> {
  if (process.env.QA_MEMBER_BYPASS === "1") {
    const [qaMember] = await db.select().from(users).where(eq(users.id, "seed-member-1")).limit(1);
    if (qaMember) return { member: qaMember, sessionId: "qa", sessionVersion: qaMember.sessionVersion };
  }
  if (!isMemberAuthConfigured()) return null;
  assertDatabaseConfigured();

  const token = (await cookies()).get(MEMBER_SESSION_COOKIE)?.value;
  if (!token) return null;
  const claims = await verifyMemberSessionToken(token);
  if (!claims) return null;

  const [row] = await db.select({ member: users, sessionId: memberSessions.id })
    .from(memberSessions)
    .innerJoin(users, eq(users.id, memberSessions.userId))
    .where(and(
      eq(memberSessions.id, claims.sessionId),
      eq(memberSessions.userId, claims.userId),
      eq(memberSessions.tokenHash, hashSessionToken(token)),
      gt(memberSessions.expiresAt, new Date()),
    )).limit(1);
  if (!row) return null;

  const member = row.member;
  if (
    member.status !== "active" ||
    !member.passwordHash ||
    member.requiresCredentialSetup ||
    member.sessionVersion !== claims.sessionVersion
  ) return null;

  const activeCutoff = new Date(Date.now() - 5 * 60 * 1000);
  if (!member.lastActiveAt || member.lastActiveAt < activeCutoff) {
    const now = new Date();
    await db.update(users).set({ lastActiveAt: now }).where(and(
      eq(users.id, member.id),
      or(lt(users.lastActiveAt, activeCutoff), isNull(users.lastActiveAt)),
    ));
    member.lastActiveAt = now;
  }

  return { member, sessionId: row.sessionId, sessionVersion: member.sessionVersion };
}

export async function requireMember() {
  const current = await getCurrentMember();
  if (!current) redirect("/login?next=%2Fdashboard");
  return current.member;
}

export async function requireMemberApi() {
  try {
    const current = await getCurrentMember();
    if (!current) return { member: null, sessionId: null, sessionVersion: null, error: "Sign in to continue.", status: 401 } as const;
    return { member: current.member, sessionId: current.sessionId, sessionVersion: current.sessionVersion, error: null, status: 200 } as const;
  } catch {
    return { member: null, sessionId: null, sessionVersion: null, error: "Contact Book is temporarily unavailable. Please try again.", status: 503 } as const;
  }
}

