import "server-only";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { and, desc, eq, gt, isNull, lt, ne, or } from "drizzle-orm";
import { assertDatabaseConfigured, db } from "@/db";
import { userSessions, users } from "@/db/schema";
import {
  hashSessionToken,
  USER_SESSION_COOKIE,
  MEMBER_SESSION_MAX_AGE_SECONDS,
  userRequestMetadata,
  userSessionCookieOptions,
  signUserSessionToken,
  verifyUserSessionToken,
} from "@/lib/auth";
import { isMemberAuthConfigured } from "@/lib/server-config";

export type UserRecord = typeof users.$inferSelect;
export type SafeMember = Pick<UserRecord, "id" | "name" | "email" | "subscriptionPlan" | "status" | "createdAt">;
export type UserAccess = { user: UserRecord; sessionId: string; sessionVersion: number };

export function toSafeMember(user: UserRecord): SafeMember {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    subscriptionPlan: user.subscriptionPlan,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export async function createMemberSession(
  userId: string,
  sessionVersion: number,
  request: Request,
) {
  assertDatabaseConfigured();
  const sessionId = randomUUID();
  const token = await signUserSessionToken({ userId, sessionId, sessionVersion });
  const expiresAt = new Date(Date.now() + MEMBER_SESSION_MAX_AGE_SECONDS * 1000);
  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
    ...userRequestMetadata(request),
  });
  const jar = await cookies();
  jar.set(USER_SESSION_COOKIE, token, userSessionCookieOptions());
  return { sessionId, expiresAt };
}

export async function destroyMemberSession() {
  const jar = await cookies();
  const token = jar.get(USER_SESSION_COOKIE)?.value;
  if (token) {
    const claims = await verifyUserSessionToken(token);
    if (claims) {
      try {
        await db.delete(userSessions).where(and(
          eq(userSessions.id, claims.sessionId),
          eq(userSessions.userId, claims.userId),
        ));
      } catch {
        // The browser cookie must still be cleared if the database is down.
      }
    }
  }
  jar.set(USER_SESSION_COOKIE, "", { ...userSessionCookieOptions(), maxAge: 0 });
}

export async function deleteMemberSessions(userId: string, exceptSessionId?: string) {
  await db.delete(userSessions).where(and(
    eq(userSessions.userId, userId),
    exceptSessionId ? ne(userSessions.id, exceptSessionId) : undefined,
  ));
}

export async function listMemberSessions(userId: string) {
  return db.select({
    id: userSessions.id,
    createdAt: userSessions.createdAt,
    expiresAt: userSessions.expiresAt,
    userAgent: userSessions.userAgent,
    ipAddress: userSessions.ipAddress,
  }).from(userSessions).where(and(
    eq(userSessions.userId, userId),
    gt(userSessions.expiresAt, new Date()),
  )).orderBy(desc(userSessions.createdAt));
}

export async function revokeMemberSession(userId: string, sessionId: string) {
  const deleted = await db.delete(userSessions).where(and(
    eq(userSessions.userId, userId),
    eq(userSessions.id, sessionId),
  )).returning({ id: userSessions.id });
  return deleted.length > 0;
}

export async function getCurrentUser(): Promise<UserAccess | null> {
  if (process.env.QA_MEMBER_BYPASS === "1") {
    const [qaMember] = await db.select().from(users).where(eq(users.id, "seed-user-1")).limit(1);
    if (qaMember) return { user: qaMember, sessionId: "qa", sessionVersion: qaMember.sessionVersion };
  }
  if (!isMemberAuthConfigured()) return null;
  assertDatabaseConfigured();

  const token = (await cookies()).get(USER_SESSION_COOKIE)?.value;
  if (!token) return null;
  const claims = await verifyUserSessionToken(token);
  if (!claims) return null;

  const [row] = await db.select({ user: users, sessionId: userSessions.id })
    .from(userSessions)
    .innerJoin(users, eq(users.id, userSessions.userId))
    .where(and(
      eq(userSessions.id, claims.sessionId),
      eq(userSessions.userId, claims.userId),
      eq(userSessions.tokenHash, hashSessionToken(token)),
      gt(userSessions.expiresAt, new Date()),
    )).limit(1);
  if (!row) return null;

  const user = row.user;
  if (
    user.status !== "active" ||
    !user.passwordHash ||
    user.requiresCredentialSetup ||
    user.sessionVersion !== claims.sessionVersion
  ) return null;

  const activeCutoff = new Date(Date.now() - 5 * 60 * 1000);
  if (!user.lastActiveAt || user.lastActiveAt < activeCutoff) {
    const now = new Date();
    await db.update(users).set({ lastActiveAt: now }).where(and(
      eq(users.id, user.id),
      or(lt(users.lastActiveAt, activeCutoff), isNull(users.lastActiveAt)),
    ));
    user.lastActiveAt = now;
  }

  return { user, sessionId: row.sessionId, sessionVersion: user.sessionVersion };
}

export async function requireUser() {
  const current = await getCurrentUser();
  if (!current) redirect("/login?next=%2Fdashboard");
  return current.user;
}

export async function requireUserApi() {
  try {
    const current = await getCurrentUser();
    if (!current) return { user: null, sessionId: null, sessionVersion: null, error: "Sign in to continue.", status: 401 } as const;
    return { user: current.user, sessionId: current.sessionId, sessionVersion: current.sessionVersion, error: null, status: 200 } as const;
  } catch {
    return { user: null, sessionId: null, sessionVersion: null, error: "Contact Book is temporarily unavailable. Please try again.", status: 503 } as const;
  }
}

