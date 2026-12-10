import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import { getRuntimeDatabaseUrl, ServerConfigurationError } from "@/lib/server-config";

// The URL is selected lazily so a missing database configuration does not prevent
// public pages or a production build from starting. Runtime queries use the pooled
// URL when supplied; migrations use DATABASE_URL directly.
function runtimeConnectionString() {
  try {
    return getRuntimeDatabaseUrl();
  } catch (error) {
    if (error instanceof ServerConfigurationError) return "postgresql://contactbook:contactbook@127.0.0.1:5432/contactbook";
    throw error;
  }
}

const poolGlobal = globalThis as typeof globalThis & { contactBookPool?: Pool };
export const pool = poolGlobal.contactBookPool ?? new Pool({
  connectionString: runtimeConnectionString(),
  max: 5,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
});
if (process.env.NODE_ENV !== "production") poolGlobal.contactBookPool = pool;

export const db = drizzle(pool, { schema });

export function assertDatabaseConfigured() {
  getRuntimeDatabaseUrl();
}
