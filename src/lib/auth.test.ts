import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server-config", () => ({
  getMemberSessionSecret: () => "test-secret-that-is-long-enough-for-hs256",
}));

import {
  generateCredentialSetupToken,
  hashCredentialSetupToken,
  hashPassword,
  hashSessionToken,
  MEMBER_SESSION_MAX_AGE_SECONDS,
  memberSessionCookieOptions,
  signMemberSessionToken,
  verifyMemberSessionToken,
  verifyPassword,
} from "@/lib/auth";

describe("native member credential and session primitives", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("hashes passwords with bcrypt and verifies without storing plaintext", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash).not.toContain("correct horse battery staple");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("wrong password", hash)).toBe(false);
  });

  it("signs and verifies member session claims", async () => {
    const token = await signMemberSessionToken({ userId: "member-1", sessionId: "session-1", sessionVersion: 3 });
    expect(await verifyMemberSessionToken(token)).toEqual({
      userId: "member-1",
      sessionId: "session-1",
      sessionVersion: 3,
    });
  });

  it("rejects tampered tokens", async () => {
    const token = await signMemberSessionToken({ userId: "member-1", sessionId: "session-1", sessionVersion: 3 });
    const tampered = `${token.slice(0, -2)}xx`;
    expect(await verifyMemberSessionToken(tampered)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const token = await signMemberSessionToken({ userId: "member-1", sessionId: "session-1", sessionVersion: 0 });
    vi.setSystemTime(new Date("2026-01-09T00:00:00.000Z"));
    expect(await verifyMemberSessionToken(token)).toBeNull();
  });

  it("sets secure, HTTP-only cookie attributes and a seven-day lifetime", () => {
    vi.stubEnv("NODE_ENV", "production");
    const production = memberSessionCookieOptions();
    expect(production).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: MEMBER_SESSION_MAX_AGE_SECONDS,
    });

    vi.stubEnv("NODE_ENV", "test");
    expect(memberSessionCookieOptions().secure).toBe(false);
  });

  it("generates unpredictable one-time credential setup tokens", () => {
    const first = generateCredentialSetupToken();
    const second = generateCredentialSetupToken();

    expect(first.token).not.toBe(second.token);
    expect(first.token.length).toBeGreaterThan(30);
    expect(first.tokenHash).toBe(hashCredentialSetupToken(first.token));
    expect(first.tokenHash).toHaveLength(64);
    expect(first.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("hashes session tokens deterministically", () => {
    expect(hashSessionToken("token")).toBe(hashSessionToken("token"));
    expect(hashSessionToken("token")).not.toBe(hashSessionToken("other"));
  });
});
