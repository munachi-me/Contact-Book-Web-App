import { and, desc, ilike, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { paginationSchema } from "@/lib/validation";
import { toApiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const search = query.get("q")?.trim();
    const action = query.get("action")?.trim();
    const conditions = [
      search ? or(ilike(adminAuditLogs.adminUsername, `%${search}%`), ilike(adminAuditLogs.action, `%${search}%`), ilike(adminAuditLogs.resourceType, `%${search}%`), ilike(adminAuditLogs.resourceId, `%${search}%`), sql`${adminAuditLogs.metadata}::text ilike ${`%${search}%`}`) : undefined,
      action ? ilike(adminAuditLogs.action, `%${action}%`) : undefined,
    ].filter(Boolean);
    const where = conditions.length ? and(...conditions) : undefined;
    const [total] = await db.select({ value: sql<number>`count(*)` }).from(adminAuditLogs).where(where);
    const entries = await db.select().from(adminAuditLogs).where(where).orderBy(desc(adminAuditLogs.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    return NextResponse.json({ entries, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
