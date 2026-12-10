import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAuthServer: vi.fn(),
  resolveNeonAuthLogging: vi.fn(),
  getMemberAuthConfig: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@neon/auth/server", () => ({
  createAuthServer: mocks.createAuthServer,
  resolveNeonAuthLogging: mocks.resolveNeonAuthLogging,
}));
vi.mock("@/lib/server-config", () => ({ getMemberAuthConfig: mocks.getMemberAuthConfig }));

import { createManagedAuthIdentity, ManagedAuthIdentityError } from "@/lib/member-identities";

type IsolatedContext = {
  getCookies: () => string;
  setCookie: (...args: unknown[]) => void;
  getHeader: (name: string) => string | null;
  getOrigin: () => string;
  getFramework: () => string;
};

describe("admin-provisioned Managed Auth identities", () => {
  let context: IsolatedContext | undefined;
  let signUpEmail: ReturnType<typeof vi.fn>;
  let signOut: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    context = undefined;
    mocks.getMemberAuthConfig.mockReturnValue({ baseUrl: "https://auth.example.test", cookieSecret: "x".repeat(32) });
    mocks.resolveNeonAuthLogging.mockReturnValue({});
    signUpEmail = vi.fn();
    signOut = vi.fn().mockImplementation(async () => {
      context?.setCookie("neon-auth.session_token", "", { maxAge: 0 });
      return { data: { success: true }, error: null };
    });
    mocks.createAuthServer.mockImplementation((config: { context: () => IsolatedContext }) => {
      context = config.context();
      return { signUp: { email: signUpEmail }, signOut };
    });
  });

  it("creates a password identity without reading or persisting administrator cookies", async () => {
    signUpEmail.mockResolvedValue({
      data: { user: { id: "neon-user-id", name: "Legacy Member", email: "legacy@example.test", emailVerified: false } },
      error: null,
    });

    const identity = await createManagedAuthIdentity({
      name: "Legacy Member",
      email: "legacy@example.test",
      password: "temporary-password",
      origin: "https://app.example.test",
    });

    expect(identity).toEqual({ id: "neon-user-id", name: "Legacy Member", email: "legacy@example.test", emailVerified: false });
    expect(signUpEmail).toHaveBeenCalledWith({ name: "Legacy Member", email: "legacy@example.test", password: "temporary-password" });
    expect(context?.getCookies()).toBe("");
    expect(context?.getHeader("ORIGIN")).toBe("https://app.example.test");
    expect(context?.getHeader("cookie")).toBeNull();
    expect(context?.getOrigin()).toBe("https://app.example.test");
    expect(context?.getFramework()).toBe("nextjs");
    expect(context?.setCookie("session", "sensitive", { httpOnly: true })).toBeUndefined();
    expect(mocks.createAuthServer).toHaveBeenCalledWith(expect.objectContaining({
      baseUrl: "https://auth.example.test",
      cookieSecret: "x".repeat(32),
      sameSite: "strict",
    }));
  });

  it("clears the session cookie created by sign-up without exposing it to the administrator", async () => {
    signUpEmail.mockImplementation(async () => {
      context?.setCookie("neon-auth.session_token", "new-member-session", { maxAge: 3600 });
      return { data: { user: { id: "neon-user-id", name: "Member", email: "member@example.test" } }, error: null };
    });

    await createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null });

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(context?.getCookies()).toBe("");
  });

  it("normalizes the email returned by Managed Auth", async () => {
    signUpEmail.mockResolvedValue({ data: { user: { id: "neon-user-id", name: "Member", email: "Member@Example.test" } }, error: null });
    const identity = await createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null });
    expect(identity.email).toBe("member@example.test");
  });

  it("maps existing users, provider validation failures, and upstream outages to safe errors", async () => {
    signUpEmail.mockResolvedValue({ data: null, error: { status: 409, code: undefined, message: "duplicate" } });
    await expect(createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null }))
      .rejects.toMatchObject({ name: "ManagedAuthIdentityError", status: 409, message: "That email address is already registered in Managed Auth." });

    signUpEmail.mockResolvedValue({ data: null, error: { status: 422, code: "INVALID_EMAIL", message: "provider detail" } });
    await expect(createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null }))
      .rejects.toMatchObject({ status: 422, message: "Neon Managed Auth rejected this account request." });

    signUpEmail.mockResolvedValue({ data: null, error: { status: 503, code: "UPSTREAM", message: "provider detail" } });
    await expect(createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null }))
      .rejects.toMatchObject({ status: 503, message: "Neon Managed Auth is temporarily unavailable." });
  });

  it("rejects incomplete provider responses without exposing provider data", async () => {
    signUpEmail.mockResolvedValue({ data: { user: { id: "", email: "member@example.test" } }, error: null });
    await expect(createManagedAuthIdentity({ name: "Member", email: "member@example.test", password: "temporary-password", origin: null }))
      .rejects.toBeInstanceOf(ManagedAuthIdentityError);
  });
});
