import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ requireUserApi: vi.fn() }));

vi.mock("@/lib/user-session", () => ({
  requireUserApi: mocks.requireUserApi,
  toSafeMember: (user: Record<string, unknown>) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    subscriptionPlan: user.subscriptionPlan,
    status: user.status,
  }),
}));

import { GET } from "@/app/api/auth/me/route";

describe("current native user endpoint", () => {
  beforeEach(() => {
    mocks.requireUserApi.mockReset();
  });

  it("returns a safe user payload for an authenticated session", async () => {
    mocks.requireUserApi.mockResolvedValue({
      user: { id: "user-1", name: "User", email: "user@example.test", subscriptionPlan: "free", status: "active", passwordHash: "hash" },
      sessionId: "session-1",
      sessionVersion: 0,
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.user).toMatchObject({ id: "user-1", email: "user@example.test" });
    expect(body.user).not.toHaveProperty("passwordHash");
  });

  it("returns 401 without a session", async () => {
    mocks.requireUserApi.mockResolvedValue({ user: null, status: 401, error: "Sign in required." });
    const response = await GET();
    expect(response.status).toBe(401);
  });
});
