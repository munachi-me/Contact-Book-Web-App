import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { normalizePostgresSslMode } from "./src/lib/database-url";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Drizzle migrations must run against the direct (non-pooler) connection.
    url: normalizePostgresSslMode(process.env.DATABASE_URL ?? "postgresql://contactbook:contactbook@localhost:5432/contactbook"),
  },
  strict: true,
  verbose: true,
});
