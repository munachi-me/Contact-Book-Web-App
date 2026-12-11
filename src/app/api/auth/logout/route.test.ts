import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  destroyMemberSession: vi.fn(),
  isTrustedAuthRequest: vi.fn(),
}));

vi.mock("@/lib/member-session", () => ({ destroyMemberSession: mocks.destroyMemberSession }));
vi.mock("@/lib/auth-request", () => ({ isTrustedAuthRequest: mocks.isTrustedAuthRequest }));

import { POST } from "@/app/api/auth/logout/route";

describe("native member sign-out", () => {
  beforeEach(() => {
    mocks.destroyMemberSession.mockReset().mockResolvedValue(undefined);
    mocks.isTrustedAuthRequest.mockReset().mockReturnValue(true);
  });

  it("revokes the current session and clears the cookie", async () => {
    const response = await POST(new Request("https://app.example.test/api/auth/logout", { method: "POST" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.destroyMemberSession).toHaveBeenCalledTimes(1);
  });

  it("rejects cross-origin sign-out", async () => {
    mocks.isTrustedAuthRequest.mockReturnValue(false);
    const response = await POST(new Request("https://app.example.test/api/auth/logout", { method: "POST" }));
    expect(response.status).toBe(403);
    expect(mocks.destroyMemberSession).not.toHaveBeenCalled();
  });
});
