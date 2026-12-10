function configuredOrigin(value: string | undefined) {
  if (!value) return null;
  try { return new URL(value).origin; } catch { return null; }
}

function requestOrigins(request: Request) {
  const result = new Set<string>();
  try { result.add(new URL(request.url).origin); } catch { /* The forwarded headers below may still be usable. */ }
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
  if (host) {
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto = forwardedProto || (host.endsWith(".e2b.app") ? "https" : "http");
    try { result.add(new URL(`${proto}://${host}`).origin); } catch { /* Ignore malformed forwarding headers. */ }
  }
  return result;
}

export function isAllowedRequestOrigin(origin: string | null, request: Request, configured: (string | undefined)[] = []) {
  if (!origin) return true;
  let parsed: URL;
  try { parsed = new URL(origin); } catch { return false; }
  if (parsed.origin !== origin || !["http:", "https:"].includes(parsed.protocol)) return false;
  const allowlist = new Set(configured.map(configuredOrigin).filter((value): value is string => Boolean(value)));
  for (const requestOrigin of requestOrigins(request)) allowlist.add(requestOrigin);
  return allowlist.has(origin);
}

export function isArenaPreviewOrigin(origin: string | null, request: Request) {
  if (!origin || !isAllowedRequestOrigin(origin, request)) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && /^\d+-[a-z0-9-]+\.e2b\.app$/i.test(parsed.hostname);
  } catch { return false; }
}

export function trustedPreviewOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return isArenaPreviewOrigin(origin, request) ? origin : null;
}
