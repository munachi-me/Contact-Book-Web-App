import { describe, expect, it } from "vitest";
import { normalizePostgresSslMode } from "@/lib/database-url";

const base = "postgresql://user:pass@db.example.test:5432/contacts";

describe("PostgreSQL SSL mode normalization", () => {
  it.each(["require", "prefer", "verify-ca"])("upgrades the legacy %s alias to verify-full", (mode) => {
    const url = new URL(normalizePostgresSslMode(`${base}?sslmode=${mode}`));
    expect(url.searchParams.get("sslmode")).toBe("verify-full");
  });

  it("keeps an existing verify-full mode and does not duplicate it", () => {
    const normalized = normalizePostgresSslMode(`${base}?sslmode=verify-full`);
    expect(normalized).toBe(`${base}?sslmode=verify-full`);
    expect(normalized.match(/sslmode=/g)).toHaveLength(1);
  });

  it("replaces duplicate sslmode parameters with one explicit mode", () => {
    const normalized = normalizePostgresSslMode(`${base}?sslmode=require&sslmode=prefer`);
    const url = new URL(normalized);
    expect(url.searchParams.getAll("sslmode")).toEqual(["verify-full"]);
  });

  it("preserves unrelated connection parameters", () => {
    const normalized = normalizePostgresSslMode(`${base}?sslmode=require&channel_binding=require&application_name=contact-book`);
    const url = new URL(normalized);
    expect(url.searchParams.get("channel_binding")).toBe("require");
    expect(url.searchParams.get("application_name")).toBe("contact-book");
    expect(url.searchParams.get("sslmode")).toBe("verify-full");
  });

  it("does not enable TLS when no sslmode was configured", () => {
    expect(normalizePostgresSslMode(base)).toBe(base);
  });

  it("leaves an intentional non-strict mode untouched", () => {
    const disabled = `${base}?sslmode=disable`;
    expect(normalizePostgresSslMode(disabled)).toBe(disabled);
  });
});
