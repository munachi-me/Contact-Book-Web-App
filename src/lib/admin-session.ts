import "server-only";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { assertDatabaseConfigured, db } from "@/db";
import { adminSessions } from "@/db/schema";
import { getAdminCredentials, isAdminAuthenticationConfigured } from "@/lib/server-config";

const COOKIE_NAME = "contact_book_admin";
const SESSION_SECONDS = 60 * 60 * 8;

type AdminSession = { id: string; username: string; expiresAt: Date };

function digest(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function constantTimeEqual(left: string, right: string, secret: string) {
  const a = Buffer.from(digest(left, secret), "hex");
  const b = Buffer.from(digest(right, secret), "hex");
  return timingSafeEqual(a, b);
}

export async function createAdminSession() {
  assertDatabaseConfigured();
  const { sessionSecret } = getAdminCredentials();
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const signature = digest(`${id}.${token}`, sessionSecret);
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  await db.insert(adminSessions).values({ id, tokenHash: digest(token, sessionSecret), expiresAt });
  const jar = await cookies();
  // Expire the old page-scoped cookie from earlier deployments; admin API
  // routes live below /api/admin and need the replacement sent on both paths.
  jar.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: 0 });
  jar.set(COOKIE_NAME, `${id}.${token}.${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });
  return expiresAt;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isAdminAuthenticationConfigured()) return null;
  assertDatabaseConfigured();
  const { username, sessionSecret } = getAdminCredentials();
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, token, signature] = parts;
  if (!id || !token || !signature || !constantTimeEqual(signature, digest(`${id}.${token}`, sessionSecret), sessionSecret)) return null;
  const now = new Date();
  const [session] = await db.select().from(adminSessions)
    .where(and(eq(adminSessions.id, id), gt(adminSessions.expiresAt, now))).limit(1);
  if (!session || !constantTimeEqual(session.tokenHash, digest(token, sessionSecret), sessionSecret)) return null;
  return { id: session.id, username, expiresAt: session.expiresAt };
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const value = jar.get(COOKIE_NAME)?.value;
  if (value && isAdminAuthenticationConfigured()) {
    try {
      const id = value.split(".", 1)[0];
      if (id) await db.delete(adminSessions).where(eq(adminSessions.id, id));
    } catch {
      // Clear the browser cookie even when the database is temporarily down.
    }
  }
  jar.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  jar.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: 0 });
}
