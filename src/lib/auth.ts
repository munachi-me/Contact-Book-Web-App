import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { getMemberSessionSecret } from "@/lib/server-config";

export const MEMBER_SESSION_COOKIE = "contact_book_member_session";
export const MEMBER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const CREDENTIAL_SETUP_TTL_MS = 60 * 60 * 24 * 1000;

const SESSION_ISSUER = "contact-book";
const SESSION_AUDIENCE = "contact-book-member";
const SESSION_ALGORITHM = "HS256";
const BCRYPT_ROUNDS = 12;

// A real cost-12 hash keeps login timing comparable for unknown or
// credential-less accounts without granting any password access.
export const DUMMY_PASSWORD_HASH = "$2b$12$CR14LH0/o364DwS5Lo./6eVoe3eua0/FcBPfhteCe2syeJx2mkXTW";

export type MemberSessionClaims = {
  userId: string;
  sessionId: string;
  sessionVersion: number;
};

function sessionKey() {
  return new TextEncoder().encode(getMemberSessionSecret());
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function memberSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: MEMBER_SESSION_MAX_AGE_SECONDS,
  };
}

export async function signMemberSessionToken(input: MemberSessionClaims) {
  return new SignJWT({ sid: input.sessionId, sv: input.sessionVersion })
    .setProtectedHeader({ alg: SESSION_ALGORITHM })
    .setSubject(input.userId)
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MEMBER_SESSION_MAX_AGE_SECONDS}s`)
    .sign(sessionKey());
}

export async function verifyMemberSessionToken(token: string): Promise<MemberSessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, sessionKey(), {
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      algorithms: [SESSION_ALGORITHM],
      clockTolerance: 5,
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string" ||
      typeof payload.sv !== "number" ||
      !Number.isInteger(payload.sv)
    ) return null;
    return { userId: payload.sub, sessionId: payload.sid, sessionVersion: payload.sv };
  } catch {
    return null;
  }
}

export function generateCredentialSetupToken() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashSessionToken(token),
    expiresAt: new Date(Date.now() + CREDENTIAL_SETUP_TTL_MS),
  };
}

export function hashCredentialSetupToken(token: string) {
  return hashSessionToken(token);
}

export function memberRequestMetadata(request: Request) {
  const forwarded = request.headers.get("x-vercel-forwarded-for")
    ?? request.headers.get("x-forwarded-for")
    ?? request.headers.get("x-real-ip");
  return {
    userAgent: request.headers.get("user-agent")?.trim().slice(0, 512) || null,
    ipAddress: forwarded?.split(",")[0]?.trim().slice(0, 64) || null,
  };
}
