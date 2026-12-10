import { NextResponse } from "next/server";
import { db, assertDatabaseConfigured } from "@/db";
import { users } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited } from "@/lib/http";
import { normalizeMemberEmail, resolveMemberEmailMatch } from "@/lib/member-identity-policy";
import { isAllowedMemberAuthRoute } from "@/lib/member-auth-routes";
import { sql } from "drizzle-orm";

type AuthMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type AuthRouteContext = { params: Promise<{ path: string[] }> };
type PreparedSignup = { request: Request; email: string | null };

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function prepareSignupRequest(request: Request): Promise<PreparedSignup | NextResponse> {
  let body: unknown;
  try {
    body = await readJsonLimited<unknown>(request, 16 * 1024);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return apiError("Authentication request is too large.", 413);
    if (error instanceof InvalidJsonBodyError) return apiError("Authentication request must be valid JSON.", 400);
    return apiError("Could not read the authentication request.", 400);
  }

  const payload = typeof body === "object" && body !== null && !Array.isArray(body)
    ? body as Record<string, unknown>
    : null;
  const email = typeof payload?.email === "string" ? normalizeMemberEmail(payload.email) : null;
  const serialized = JSON.stringify(body);
  if (serialized === undefined) return apiError("Authentication request must be valid JSON.", 400);

  // The original body was consumed by the bounded reader. Replay the parsed
  // request for the Neon handler while preserving its auth headers and origin.
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  const replay = new Request(request.url, {
    method: request.method,
    headers,
    body: serialized,
    signal: request.signal,
  });
  return { request: replay, email };
}

async function rejectUnlinkedLegacyRegistration(email: string | null) {
  if (!email || email.length > 320) return null;

  try {
    assertDatabaseConfigured();
    const profiles = await db.select({ id: users.id }).from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`).limit(2);
    const match = resolveMemberEmailMatch(profiles);
    if (match.status === "none") return null;
    return NextResponse.json({
      code: "CONTACT_BOOK_PROFILE_LINK_REQUIRED",
      message: "Unable to register with these details. Sign in if you already have a Contact Book account; if you have a legacy profile, ask the administrator to link it."
    }, { status: 409 });
  } catch {
    return apiError("Contact Book is temporarily unavailable. Please try again.", 503);
  }
}

function makeHandler(method: AuthMethod) {
  return async (request: Request, context: AuthRouteContext) => {
    try {
      const { path } = await context.params;
      if (!isAllowedMemberAuthRoute(method, path)) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }

      let forwardedRequest = request;
      if (method === "POST" && path.join("/") === "sign-up/email") {
        const prepared = await prepareSignupRequest(request);
        if (prepared instanceof NextResponse) return prepared;
        forwardedRequest = prepared.request;
        const blocked = await rejectUnlinkedLegacyRegistration(prepared.email);
        if (blocked) return blocked;
      }
      return await getMemberAuth().handler()[method](forwardedRequest, context);
    } catch {
      return NextResponse.json(
        { error: "Member authentication is not configured or temporarily unavailable." },
        { status: 503 },
      );
    }
  };
}

export const GET = makeHandler("GET");
export const POST = makeHandler("POST");
export const PUT = makeHandler("PUT");
export const PATCH = makeHandler("PATCH");
export const DELETE = makeHandler("DELETE");
