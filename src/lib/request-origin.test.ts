import { describe, expect, it } from "vitest";
import { isAllowedRequestOrigin, isArenaPreviewOrigin, trustedPreviewOrigin } from "@/lib/request-origin";

describe("request-origin allowlist", () => {
  it("accepts a configured canonical origin and the same request origin", () => {
    const request = new Request("https://contacts.example.test/api/auth", { headers: { origin: "https://contacts.example.test" } });
    expect(isAllowedRequestOrigin("https://contacts.example.test", request, ["https://contacts.example.test/"])).toBe(true);
    expect(isAllowedRequestOrigin("https://contacts.example.test", request)).toBe(true);
  });

  it("allows only matching secure Arena preview origins", () => {
    const origin = "https://3000-sandbox-abc.e2b.app";
    const request = new Request(`${origin}/api/auth`, { headers: { origin, "x-forwarded-host": "3000-sandbox-abc.e2b.app", "x-forwarded-proto": "https" } });
    expect(isArenaPreviewOrigin(origin, request)).toBe(true);
    expect(trustedPreviewOrigin(request)).toBe(origin);
  });

  it("rejects unrelated, malformed, non-HTTPS preview and path-bearing origins", () => {
    const request = new Request("https://app.example.test/api/auth", { headers: { origin: "https://app.example.test" } });
    expect(isAllowedRequestOrigin("https://attacker.example", request)).toBe(false);
    expect(isAllowedRequestOrigin("https://app.example.test/path", request)).toBe(false);
    expect(isArenaPreviewOrigin("http://3000-sandbox-abc.e2b.app", request)).toBe(false);
    expect(trustedPreviewOrigin(request)).toBeNull();
  });
});
