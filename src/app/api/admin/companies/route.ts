import { count, desc, eq, ilike, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { companies, contacts, users } from "@/db/schema";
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
    const where = search ? or(ilike(companies.name, `%${search}%`), ilike(companies.industry, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined;
    const [total] = await db.select({ value: count() }).from(companies).innerJoin(users, eq(users.id, companies.ownerId)).where(where);
    const rows = await db.select({ id: companies.id, name: companies.name, industry: companies.industry, ownerId: companies.ownerId, createdAt: companies.createdAt, memberName: users.name, memberEmail: users.email, contactsCount: count(contacts.id) })
      .from(companies).innerJoin(users, eq(users.id, companies.ownerId)).leftJoin(contacts, eq(contacts.companyId, companies.id))
      .where(where).groupBy(companies.id, users.id).orderBy(desc(companies.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    await recordAdminAction({ adminUsername: access.admin.username, action: "companies.admin_list_viewed", resourceType: "company_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
    return NextResponse.json({ companies: rows, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
