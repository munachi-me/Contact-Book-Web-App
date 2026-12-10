import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  assertDatabaseConfigured: vi.fn(),
  getMemberAuth: vi.fn(),
  upstreamGet: vi.fn(),
  upstreamPost: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  db: { select: mocks.select },
  assertDatabaseConfigured: mocks.assertDatabaseConfigured,
}));
vi.mock("@/lib/auth", () => ({ getMemberAuth: mocks.getMemberAuth }));

import { GET, POST } from "@/app/api/auth/[...path]/route";

function queueSelectResults(...results: Array<unknown[] | Error>) {
  const pending = [...results];
  mocks.select.mockImplementation(() => {
    const result = pending.shift();
    const query = {
      from: vi.fn(() => query),
      where: vi.fn(() => query),
      limit: vi.fn(async () => {
        if (result instanceof Error) throw result;
        return result ?? [];
      }),
    };
    return query;
  });
}

function authContext(path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function signupRequest(email = "legacy@example.test") {
  return new Request("https://app.example.test/api/auth/sign-up/email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Legacy Member", email, password: "strong-enough-password" }),
  });
}

describe("member Managed Auth route guard", () => {
  beforeEach(() => {
    queueSelectResults();
    mocks.assertDatabaseConfigured.mockReset();
    mocks.getMemberAuth.mockReset();
    mocks.upstreamGet.mockReset();
    mocks.upstreamPost.mockReset();
    mocks.upstreamGet.mockResolvedValue(new Response("auth-get-ok", { status: 200 }));
    mocks.upstreamPost.mockResolvedValue(new Response("auth-post-ok", { status: 200 }));
    mocks.getMemberAuth.mockReturnValue({
      handler: () => ({ GET: mocks.upstreamGet, POST: mocks.upstreamPost }),
    });
  });

  it("blocks public signup for an unlinked legacy profile without revealing the submitted address", async () => {
    queueSelectResults([{ id: "stable-local-id" }], []);
    const response = await POST(signupRequest("  Legacy@Example.test  "), authContext(["sign-up", "email"]));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.code).toBe("CONTACT_BOOK_PROFILE_LINK_REQUIRED");
    expect(body.message).toMatch(/ask the administrator to link it/i);
    expect(body.message).not.toContain("Legacy@Example.test");
    expect(mocks.upstreamPost).not.toHaveBeenCalled();
  });

  it("fails closed on ambiguous normalized legacy profiles", async () => {
    queueSelectResults([{ id: "local-one" }, { id: "local-two" }]);
    const response = await POST(signupRequest(), authContext(["sign-up", "email"]));
    expect(response.status).toBe(409);
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.upstreamPost).not.toHaveBeenCalled();
  });

  it("allows new registrations but rejects registration for any existing local profile", async () => {
    queueSelectResults([]);
    const newAccountResponse = await POST(signupRequest("new@example.test"), authContext(["sign-up", "email"]));
    expect(newAccountResponse.status).toBe(200);
    expect(mocks.upstreamPost).toHaveBeenCalledTimes(1);
    expect(await mocks.upstreamPost.mock.calls[0]![0].json()).toMatchObject({ email: "new@example.test" });

    mocks.upstreamPost.mockClear();
    mocks.select.mockClear();
    queueSelectResults([{ id: "local-linked" }]);
    const linkedResponse = await POST(signupRequest("linked@example.test"), authContext(["sign-up", "email"]));
    expect(linkedResponse.status).toBe(409);
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.upstreamPost).not.toHaveBeenCalled();
  });

  it("returns a temporary-unavailable response if the profile guard cannot query the database", async () => {
    queueSelectResults(new Error("database unavailable"));
    const response = await POST(signupRequest(), authContext(["sign-up", "email"]));
    expect(response.status).toBe(503);
    expect(mocks.upstreamPost).not.toHaveBeenCalled();
  });

  it("does not proxy Google, verification, or other non-allowlisted auth operations", async () => {
    const response = await POST(signupRequest(), authContext(["sign-in", "social"]));
    expect(response.status).toBe(404);
    expect(mocks.getMemberAuth).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();

    const verifyResponse = await GET(new Request("https://app.example.test/api/auth/verify-email"), authContext(["verify-email"]));
    expect(verifyResponse.status).toBe(404);
  });

  it("rejects oversized signup bodies before passing them to Managed Auth", async () => {
    const request = new Request("https://app.example.test/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "large@example.test", padding: "x".repeat(17 * 1024) }),
    });
    const response = await POST(request, authContext(["sign-up", "email"]));
    expect(response.status).toBe(413);
    expect(mocks.upstreamPost).not.toHaveBeenCalled();
  });
});
