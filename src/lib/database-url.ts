const STRICT_SSL_ALIASES = new Set(["prefer", "require", "verify-ca"]);

/**
 * pg currently treats prefer/require/verify-ca as verify-full but warns that
 * pg 9 will weaken them. Make the existing strict behaviour explicit while
 * leaving intentional non-strict modes and unconfigured SSL untouched.
 */
export function normalizePostgresSslMode(raw: string) {
  const url = new URL(raw);
  const mode = url.searchParams.get("sslmode")?.toLowerCase();

  if (!mode || !STRICT_SSL_ALIASES.has(mode)) return raw;

  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
