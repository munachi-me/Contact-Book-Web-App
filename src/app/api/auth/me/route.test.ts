import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ requireMemberApi: vi.fn() }));

vi.mock("@/lib/member-session", () => ({
  requireMemberApi: mocks.requireMemberApi,
  toSafeMember: (member: Record<string, unknown>) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    subscriptionPlan: member.subscriptionPlan,
    status: member.status,
  }),
}));

import { GET } from "@/app/api/auth/me/route";

describe("current native member endpoint", () => {
  beforeEach(() => {
    mocks.requireMemberApi.mockReset();
  });

  it("returns a safe member payload for an authenticated session", async () => {
    mocks.requireMemberApi.mockResolvedValue({
      member: { id: "member-1", name: "Member", email: "member@example.test", subscriptionPlan: "free", status: "active", passwordHash: "hash" },
      sessionId: "session-1",
      sessionVersion: 0,
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.user).toMatchObject({ id: "member-1", email: "member@example.test" });
    expect(body.user).not.toHaveProperty("passwordHash");
  });

  it("returns 401 without a session", async () => {
    mocks.requireMemberApi.mockResolvedValue({ member: null, status: 401, error: "Sign in required." });
    const response = await GET();
    expect(response.status).toBe(401);
  });
});
