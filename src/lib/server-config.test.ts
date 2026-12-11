import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getAppOrigin, getRuntimeDatabaseUrl, validateEnvironment } from "@/lib/server-config";

function resetEnvironment() {
  for (const name of [
    "NEXT_PUBLIC_APP_URL",
    "VERCEL_ENV",
    "VERCEL_PROJECT_PRODUCTION_URL",
    "VERCEL_URL",
    "AUTH_SECRET",
    "PORT",
    "DATABASE_URL",
    "DATABASE_URL_POOLED",
    "NEON_AUTH_BASE_URL",
  ]) vi.stubEnv(name, undefined);
}

describe("application origin configuration", () => {
  beforeEach(() => resetEnvironment());
  afterEach(() => vi.unstubAllEnvs());

  it("uses the HTTPS production domain when Vercel has a stale HTTP app URL", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "contacts.example.test");
    vi.stubEnv("VERCEL_URL", "contacts-git-main.example-vercel.app");

    expect(getAppOrigin()).toBe("https://contacts.example.test");
    expect(validateEnvironment).not.toThrow();
  });

  it("uses the preview deployment URL instead of the production domain for Vercel previews", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "contacts.example.test");
    vi.stubEnv("VERCEL_URL", "contacts-feature-branch.example-vercel.app");

    expect(getAppOrigin()).toBe("https://contacts-feature-branch.example-vercel.app");
  });

  it("prefers a configured secure canonical origin", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://contacts.example.test/");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "contacts-project.example-vercel.app");

    expect(getAppOrigin()).toBe("https://contacts.example.test");
  });

  it("continues to reject insecure production origins outside Vercel", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://contacts.example.test");

    expect(() => getAppOrigin()).toThrow("NEXT_PUBLIC_APP_URL must use a secure URL in production.");
  });

  it("allows localhost over HTTP during local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");

    expect(getAppOrigin()).toBe("http://localhost:3000");
  });

  it("normalizes the runtime pooled database URL to verify-full", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://user:pass@direct.example.test/contacts?sslmode=require");
    vi.stubEnv("DATABASE_URL_POOLED", "postgresql://user:pass@pooled.example.test/contacts?sslmode=require&channel_binding=require");

    const url = new URL(getRuntimeDatabaseUrl());
    expect(url.hostname).toBe("pooled.example.test");
    expect(url.searchParams.get("sslmode")).toBe("verify-full");
    expect(url.searchParams.get("channel_binding")).toBe("require");
  });
});
