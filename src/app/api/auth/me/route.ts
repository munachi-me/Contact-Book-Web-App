import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { requireUserApi, toSafeMember } from "@/lib/user-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", access.status);
  return NextResponse.json({ user: toSafeMember(access.user) }, {
    headers: { "Cache-Control": "no-store" },
  });
}
