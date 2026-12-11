import { NextResponse } from "next/server";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError } from "@/lib/http";
import { destroyMemberSession } from "@/lib/member-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  await destroyMemberSession();
  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
