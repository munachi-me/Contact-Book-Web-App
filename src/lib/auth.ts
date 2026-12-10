import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";
import { getMemberAuthConfig } from "@/lib/server-config";

export type MemberAuth = ReturnType<typeof createNeonAuth>;

let memberAuth: MemberAuth | undefined;
let memberAuthConfigKey = "";

/** Neon Managed Better Auth is the only member identity/session authority. */
export function getMemberAuth(): MemberAuth {
  const config = getMemberAuthConfig();
  const configKey = `${config.baseUrl}\u0000${config.cookieSecret}`;
  if (!memberAuth || memberAuthConfigKey !== configKey) {
    memberAuth = createNeonAuth({
      baseUrl: config.baseUrl,
      cookies: {
        // Reuse the authoritative application secret rather than introducing a
        // second, undocumented cookie-secret environment variable.
        secret: config.cookieSecret,
        sessionDataTtl: 60,
        sameSite: "strict",
      },
      // Auth SDK diagnostics can contain upstream request metadata; keep them
      // off by default and return only generic client-facing failures.
      logLevel: "silent",
    });
    memberAuthConfigKey = configKey;
  }
  return memberAuth;
}
