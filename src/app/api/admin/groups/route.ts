import { count, desc, eq, ilike, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { groupMembers, groups, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { paginationSchema } from "@/lib/validation";
import { toApiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const search = query.get("q")?.trim();
    const where = search ? or(ilike(groups.name, `%${search}%`), ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined;
    const [total] = await db.select({ value: count() }).from(groups).innerJoin(users, eq(users.id, groups.ownerId)).where(where);
    const rows = await db.select({ id: groups.id, name: groups.name, ownerId: groups.ownerId, createdAt: groups.createdAt, memberName: users.name, memberEmail: users.email, contactsCount: count(groupMembers.contactId) })
      .from(groups).innerJoin(users, eq(users.id, groups.ownerId)).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id))
      .where(where).groupBy(groups.id, users.id).orderBy(desc(groups.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    await recordAdminAction({ adminUsername: access.admin.username, action: "groups.admin_list_viewed", resourceType: "group_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
    return NextResponse.json({ groups: rows, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
