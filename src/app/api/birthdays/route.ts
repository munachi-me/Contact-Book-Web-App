import { NextResponse } from "next/server";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    return NextResponse.json(await loadBirthdayDashboard(access.member.id));
  } catch (error) {
    return toApiError(error);
  }
}
