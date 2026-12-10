import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export async function PATCH(_request: NextRequest, { params }: { params: Promise<{ notificationId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { notificationId } = await params;
    const [notification] = await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, notificationId), eq(notifications.userId, access.member.id))).returning({ id: notifications.id, readAt: notifications.readAt });
    return notification ? NextResponse.json({ notification }) : apiError("Notification not found.", 404);
  } catch (error) {
    return toApiError(error);
  }
}
