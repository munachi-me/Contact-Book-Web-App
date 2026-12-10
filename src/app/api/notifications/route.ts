import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const rows = await db.select().from(notifications).where(eq(notifications.userId, access.member.id)).orderBy(desc(notifications.createdAt)).limit(50);
    return NextResponse.json({ notifications: rows, unreadCount: rows.filter((entry) => !entry.readAt).length });
  } catch (error) {
    return toApiError(error);
  }
}
