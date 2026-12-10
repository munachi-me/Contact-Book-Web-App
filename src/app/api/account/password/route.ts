import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const schema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12).max(128) });

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const { currentPassword, newPassword } = schema.parse(await request.json());
    const result = await getMemberAuth().changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
    if (result.error) return apiError("Current password is incorrect or the password could not be changed.", 400);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "settings.password_changed", resourceType: "user", resourceId: access.member.id });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
