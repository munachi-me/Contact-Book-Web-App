import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { paginationSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const q = query.get("q")?.trim();
    const where = and(eq(activityLogs.userId, access.user.id), q ? or(ilike(activityLogs.action, `%${q}%`), ilike(activityLogs.resourceType, `%${q}%`)) : undefined);
    const [total] = await db.select({ value: count() }).from(activityLogs).where(where);
    const rows = await db.select().from(activityLogs).where(where).orderBy(desc(activityLogs.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    return NextResponse.json({ activity: rows, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
