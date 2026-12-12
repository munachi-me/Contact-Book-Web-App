import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const rows = await db.select().from(notifications).where(eq(notifications.userId, access.user.id)).orderBy(desc(notifications.createdAt)).limit(50);
    return NextResponse.json({ notifications: rows, unreadCount: rows.filter((entry) => !entry.readAt).length });
  } catch (error) {
    return toApiError(error);
  }
}
