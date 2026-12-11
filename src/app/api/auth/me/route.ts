import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { requireMemberApi, toSafeMember } from "@/lib/member-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  return NextResponse.json({ user: toSafeMember(access.member) }, {
    headers: { "Cache-Control": "no-store" },
  });
}
