import { NextResponse } from "next/server";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    return NextResponse.json(await loadBirthdayDashboard(access.user.id));
  } catch (error) {
    return toApiError(error);
  }
}
