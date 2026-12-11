import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  update: vi.fn(),
  verifyPassword: vi.fn(),
  createMemberSession: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
  isMemberAuthConfigured: vi.fn(),
  checkRate: vi.fn(),
  recordFailure: vi.fn(),
  clearFailures: vi.fn(),
  rateKeys: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: mocks.select, update: mocks.update } }));
vi.mock("@/lib/auth", () => ({
  DUMMY_PASSWORD_HASH: "$2b$12$dummy-hash",
  verifyPassword: mocks.verifyPassword,
}));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));
vi.mock("@/lib/server-config", () => ({ isMemberAuthConfigured: mocks.isMemberAuthConfigured }));
vi.mock("@/lib/member-session", () => ({
  createMemberSession: mocks.createMemberSession,
  toSafeMember: (member: Record<string, unknown>) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
    lastActiveAt: member.lastActiveAt,
  }),
}));
vi.mock("@/lib/member-login-rate-limit", () => ({
  memberLoginRateKeys: mocks.rateKeys,
  checkMemberLoginRateLimit: mocks.checkRate,
  recordMemberLoginFailure: mocks.recordFailure,
  clearMemberLoginFailures: mocks.clearFailures,
}));

import { POST } from "@/app/api/auth/login/route";

const activeMember = {
  id: "member-1",
  name: "Member",
  email: "member@example.test",
  passwordHash: "$2b$12$real-hash",
  requiresCredentialSetup: false,
  sessionVersion: 4,
  status: "active",
  subscriptionPlan: "free",
};

function request(body: unknown, origin = "https://app.example.test") {
  return new Request("https://app.example.test/api/auth/login", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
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

describe("native member sign-in", () => {
  beforeEach(() => {
    queueMember(activeMember);
    mocks.update.mockReset().mockReturnValue({ set: vi.fn(() => ({ where: vi.fn(async () => undefined) })) });
    mocks.verifyPassword.mockReset().mockResolvedValue(true);
    mocks.createMemberSession.mockReset().mockResolvedValue({ sessionId: "session-id", expiresAt: new Date() });
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
    mocks.isMemberAuthConfigured.mockReset().mockReturnValue(true);
    mocks.checkRate.mockReset().mockResolvedValue({ blocked: false, retryAfter: 0 });
    mocks.recordFailure.mockReset().mockResolvedValue(undefined);
    mocks.clearFailures.mockReset().mockResolvedValue(undefined);
    mocks.rateKeys.mockReset().mockReturnValue(["email-key", "ip-key"]);
  });

  it("verifies the password, updates activity, and starts a native session", async () => {
    const response = await POST(request({ email: " Member@Example.test ", password: "correct-password" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.verifyPassword).toHaveBeenCalledWith("correct-password", "$2b$12$real-hash");
    expect(mocks.update).toHaveBeenCalled();
    expect(mocks.clearFailures).toHaveBeenCalledWith(["email-key", "ip-key"]);
    expect(mocks.createMemberSession).toHaveBeenCalledWith("member-1", 4, expect.any(Request));
    expect(body.user).toMatchObject({ id: "member-1", email: "member@example.test" });
    expect(body.user).not.toHaveProperty("passwordHash");
  });

  it("records a failure and returns the same generic error for a wrong password", async () => {
    mocks.verifyPassword.mockResolvedValue(false);
    const response = await POST(request({ email: "member@example.test", password: "wrong-password" }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("Invalid email or password.");
    expect(mocks.recordFailure).toHaveBeenCalledWith(["email-key", "ip-key"]);
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("does not reveal whether an email exists", async () => {
    queueMember(null);
    const response = await POST(request({ email: "missing@example.test", password: "wrong-password" }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("Invalid email or password.");
    expect(mocks.verifyPassword).toHaveBeenCalledWith("wrong-password", "$2b$12$dummy-hash");
    expect(mocks.recordFailure).toHaveBeenCalled();
  });

  it("blocks sign-in until credentials are configured", async () => {
    queueMember({ ...activeMember, requiresCredentialSetup: true });
    const response = await POST(request({ email: "member@example.test", password: "correct-password" }));

    expect(response.status).toBe(401);
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
    expect(mocks.recordFailure).toHaveBeenCalled();
  });

  it("blocks suspended members", async () => {
    queueMember({ ...activeMember, status: "suspended" });
    const response = await POST(request({ email: "member@example.test", password: "correct-password" }));

    expect(response.status).toBe(401);
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when the rate limiter blocks the request", async () => {
    mocks.checkRate.mockResolvedValue({ blocked: true, retryAfter: 120 });
    const response = await POST(request({ email: "member@example.test", password: "correct-password" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("120");
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.createMemberSession).not.toHaveBeenCalled();
  });

  it("rejects cross-origin sign-in", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(request({ email: "member@example.test", password: "correct-password" }, "https://evil.example.test"));
    expect(response.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("rejects malformed sign-in payloads", async () => {
    const response = await POST(request({ email: "not-an-email", password: "" }));
    expect(response.status).toBe(422);
    expect(mocks.select).not.toHaveBeenCalled();
  });
});
