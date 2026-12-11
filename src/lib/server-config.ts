import "server-only";
import { normalizePostgresSslMode } from "@/lib/database-url";

export class ServerConfigurationError extends Error {
  readonly publicMessage: string;

  constructor(message: string) {
    super(message);
    this.name = "ServerConfigurationError";
    this.publicMessage = message;
  }
}

type S3StorageConfig = {
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  bucket: string;
};

type MemberAuthConfig = {
  baseUrl: string;
  cookieSecret: string;
};

function value(name: string) {
  return process.env[name]?.trim() || undefined;
}

function validUrl(name: string, raw: string, protocols: readonly string[], allowPath: boolean) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ServerConfigurationError(`${name} must be a valid absolute URL.`);
  }
  if (!protocols.includes(url.protocol) || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new ServerConfigurationError(`${name} must use a supported URL without credentials, query, or fragment.`);
  }
  if (!allowPath && url.pathname !== "/") {
    throw new ServerConfigurationError(`${name} must contain only the application origin.`);
  }
  if (process.env.NODE_ENV === "production" && (url.protocol === "http:" || url.protocol === "ws:")) {
    throw new ServerConfigurationError(`${name} must use a secure URL in production.`);
  }
  return url;
}

function vercelAppOrigin() {
  const productionHost = value("VERCEL_PROJECT_PRODUCTION_URL");
  const deploymentHost = value("VERCEL_URL");
  const useProductionHost = value("VERCEL_ENV") === "production";
  const host = useProductionHost
    ? productionHost ?? deploymentHost
    : deploymentHost ?? productionHost;
  if (!host) return undefined;

  const variableName = host === productionHost ? "VERCEL_PROJECT_PRODUCTION_URL" : "VERCEL_URL";
  const rawUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(host) ? host : `https://${host}`;
  return validUrl(variableName, rawUrl, ["https:"], false).origin;
}

/**
 * Prefer the configured canonical origin. If Vercel has an insecure stale
 * value (commonly localhost copied from local setup), use its HTTPS deployment
 * origin instead; outside Vercel, production still fails closed.
 */
export function getAppOrigin() {
  const configured = value("NEXT_PUBLIC_APP_URL");
  if (!configured) return vercelAppOrigin();

  if (process.env.NODE_ENV === "production") {
    try {
      if (new URL(configured).protocol === "http:") {
        const deploymentOrigin = vercelAppOrigin();
        if (deploymentOrigin) return deploymentOrigin;
      }
    } catch {
      // Let validUrl report malformed values with the standard config error.
    }
  }

  return validUrl("NEXT_PUBLIC_APP_URL", configured, ["https:", "http:"], false).origin;
}

function databaseUrl(name: "DATABASE_URL" | "DATABASE_URL_POOLED") {
  const raw = value(name);
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ServerConfigurationError(`${name} must be a valid PostgreSQL connection URL.`);
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new ServerConfigurationError(`${name} must use a PostgreSQL connection URL.`);
  }
  return normalizePostgresSslMode(raw);
}

export function validateEnvironment() {
  const authSecret = value("AUTH_SECRET");
  if (authSecret && authSecret.length < 32) {
    throw new ServerConfigurationError("AUTH_SECRET must contain at least 32 characters.");
  }

  getAppOrigin();

  const port = value("PORT");
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
    throw new ServerConfigurationError("PORT must be an integer from 1 through 65535.");
  }

  databaseUrl("DATABASE_URL");
  databaseUrl("DATABASE_URL_POOLED");

  const neonAuthBaseUrl = value("NEON_AUTH_BASE_URL");
  if (neonAuthBaseUrl) validUrl("NEON_AUTH_BASE_URL", neonAuthBaseUrl, ["https:", "http:"], true);

}

export function getRuntimeDatabaseUrl() {
  validateEnvironment();
  const connectionString = databaseUrl("DATABASE_URL_POOLED") ?? databaseUrl("DATABASE_URL");
  if (!connectionString) {
    throw new ServerConfigurationError("DATABASE_URL_POOLED or DATABASE_URL is required for database access.");
  }
  return connectionString;
}

export function isRuntimeDatabaseConfigured() {
  try {
    return Boolean(getRuntimeDatabaseUrl());
  } catch {
    return false;
  }
}

export function getMemberAuthConfig(): MemberAuthConfig {
  validateEnvironment();
  const baseUrl = value("NEON_AUTH_BASE_URL");
  const cookieSecret = value("AUTH_SECRET");
  if (!baseUrl || !cookieSecret || cookieSecret.length < 32) {
    throw new ServerConfigurationError("Member authentication is not configured. Set NEON_AUTH_BASE_URL and a 32-character AUTH_SECRET.");
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ""), cookieSecret };
}

export function isMemberAuthConfigured() {
  try {
    getMemberAuthConfig();
    return true;
  } catch {
    return false;
  }
}

export function getAdminCredentials() {
  validateEnvironment();
  const username = value("ADMIN_USERNAME");
  const password = process.env.ADMIN_PASSWORD;
  const sessionSecret = value("ADMIN_SESSION_SECRET");
  if (!username || username.length > 100 || !password || password.length < 12 || password.length > 128 || !sessionSecret || sessionSecret.length < 32 || sessionSecret.length > 4096) {
    throw new ServerConfigurationError("Administrator authentication is disabled until ADMIN_USERNAME, a 12-character ADMIN_PASSWORD, and a 32-character ADMIN_SESSION_SECRET are configured.");
  }
  return { username, password, sessionSecret };
}

export function isAdminAuthenticationConfigured() {
  try {
    getAdminCredentials();
    getRuntimeDatabaseUrl();
    return true;
  } catch {
    return false;
  }
}

export function getS3StorageConfig(): S3StorageConfig | null {
  validateEnvironment();
  const accessKeyId = value("AWS_ACCESS_KEY_ID");
  const secretAccessKey = value("AWS_SECRET_ACCESS_KEY");
  const region = value("AWS_REGION");
  const bucket = value("S3_BUCKET");
  const endpoint = value("AWS_ENDPOINT_URL_S3");
  if (!accessKeyId || !secretAccessKey || !region || !bucket) return null;
  if (endpoint) validUrl("AWS_ENDPOINT_URL_S3", endpoint, ["https:", "http:"], true);
  if (accessKeyId.length > 256 || secretAccessKey.length > 4096 || region.length > 128 || bucket.length > 255) {
    throw new ServerConfigurationError("The configured S3-compatible storage settings exceed supported lengths.");
  }
  return { ...(endpoint ? { endpoint } : {}), accessKeyId, secretAccessKey, region, bucket };
}

export function isImageStorageConfigured() {
  try {
    return Boolean(getS3StorageConfig());
  } catch {
    return false;
  }
}
