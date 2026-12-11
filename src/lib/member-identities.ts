import "server-only";
import { createAuthServer, resolveNeonAuthLogging, type CookieOptions } from "@neon/auth/server";
import { getMemberAuthConfig } from "@/lib/server-config";

export class ManagedAuthIdentityError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ManagedAuthIdentityError";
    this.status = status;
  }
}

type ManagedAuthUser = { id: string; name: string; email: string; emailVerified?: boolean };

function createIsolatedAuth(origin: string | null) {
  const { baseUrl, cookieSecret } = getMemberAuthConfig();
  const sessionCookies = new Map<string, string>();
  const context = () => ({
    // This jar starts empty and captures only cookies returned by this isolated
    // request; it never reads or writes the current browser's cookies.
    getCookies: () => [...sessionCookies].map(([name, value]) => `${name}=${value}`).join("; "),
    setCookie: (name: string, value: string, options: CookieOptions) => {
      if (!value || options.maxAge === 0 || (options.expires && options.expires.getTime() <= Date.now())) {
        sessionCookies.delete(name);
      } else {
        sessionCookies.set(name, value);
      }
    },
    getHeader: (name: string) => name.toLowerCase() === "origin" ? origin : null,
    getOrigin: () => origin ?? "",
    getFramework: () => "nextjs",
  });
  const auth = createAuthServer({
    baseUrl,
    cookieSecret,
    sameSite: "strict",
    log: resolveNeonAuthLogging({ logLevel: "silent" }),
    context,
  });
  return { auth, sessionCookies };
}

export async function verifyManagedAuthPassword(input: { email: string; password: string; origin: string | null }): Promise<boolean> {
  const { auth, sessionCookies } = createIsolatedAuth(input.origin);
  const result = await auth.signIn.email({ email: input.email, password: input.password });
  if (sessionCookies.size) {
    try { await auth.signOut(); } catch { /* The captured session stays isolated. */ }
  }
  return !result.error;
}

/**
 * Create a member through Neon Managed Auth with an isolated request context.
 * In particular, this context never reads or writes the administrator's
 * browser cookies, even though Neon returns a session cookie on sign-up.
 */
export async function createManagedAuthIdentity(input: {
  name: string;
  email: string;
  password: string;
  origin: string | null;
}): Promise<ManagedAuthUser> {
  const { auth, sessionCookies } = createIsolatedAuth(input.origin);

  const result = await auth.signUp.email({ name: input.name, email: input.email, password: input.password });
  if (sessionCookies.size) {
    // Better Auth may issue a session as a side effect of sign-up. Revoke it
    // from this isolated context so no undisclosed member session is left over.
    try { await auth.signOut(); } catch { /* Cleanup is best-effort; the captured cookie remains isolated. */ }
  }
  if (result.error) {
    if (result.error.status === 409 || result.error.code?.includes("USER_ALREADY_EXISTS")) {
      throw new ManagedAuthIdentityError("That email address is already registered in Managed Auth.", 409);
    }
    if (result.error.status < 500 && result.error.status >= 400) {
      throw new ManagedAuthIdentityError("Neon Managed Auth rejected this account request.", 422);
    }
    throw new ManagedAuthIdentityError("Neon Managed Auth is temporarily unavailable.", 503);
  }

  const user = result.data?.user;
  if (!user || typeof user.id !== "string" || !user.id.trim() || typeof user.email !== "string" || !user.email.trim()) {
    throw new ManagedAuthIdentityError("Neon Managed Auth returned an invalid account response.", 502);
  }
  return {
    id: user.id.trim(),
    name: typeof user.name === "string" ? user.name : input.name,
    email: user.email.trim().toLowerCase(),
    emailVerified: typeof user.emailVerified === "boolean" ? user.emailVerified : false,
  };
}
