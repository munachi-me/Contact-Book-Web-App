const ALLOWED_MEMBER_AUTH_ROUTES = new Set([
  "GET get-session",
  "POST sign-in/email",
  "POST sign-up/email",
  "POST sign-out",
  "POST update-user",
  "POST change-password",
  "POST delete-user",
  "GET list-sessions",
  "POST revoke-session",
]);

/** Limit member auth to the application's email/password and session flows. */
export function isAllowedMemberAuthRoute(method: string, path: readonly string[]) {
  return ALLOWED_MEMBER_AUTH_ROUTES.has(`${method.toUpperCase()} ${path.join("/")}`);
}
