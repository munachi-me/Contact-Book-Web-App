import { count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, users } from "@/db/schema";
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
    const pattern = search ? `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%` : undefined;
    const where = pattern ? or(
      ilike(contacts.firstName, pattern), ilike(contacts.lastName, pattern), ilike(contacts.displayName, pattern),
      ilike(users.email, pattern), ilike(users.name, pattern),
      sql`${contacts.id} in (select contact_id from contact_emails where value ilike ${pattern})`,
      sql`${contacts.id} in (select contact_id from contact_phones where value ilike ${pattern})`,
    ) : undefined;
    const [total] = await db.select({ value: count() }).from(contacts).innerJoin(users, eq(users.id, contacts.ownerId)).where(where);
    const rows = await db.select({
      id: contacts.id, ownerId: contacts.ownerId, firstName: contacts.firstName, lastName: contacts.lastName,
      displayName: contacts.displayName, birthday: contacts.birthday, isFavorite: contacts.isFavorite,
      createdAt: contacts.createdAt, memberName: users.name, memberEmail: users.email,
    }).from(contacts).innerJoin(users, eq(users.id, contacts.ownerId)).where(where)
      .orderBy(desc(contacts.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
    await recordAdminAction({ adminUsername: access.admin.username, action: "contacts.admin_list_viewed", resourceType: "contact_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
    return NextResponse.json({ contacts: rows, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
