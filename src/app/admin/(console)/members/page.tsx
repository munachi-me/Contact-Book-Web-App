import type { Metadata } from "next";
import { count, desc, eq, ilike, or, and } from "drizzle-orm";
import { Users } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { paginationSchema } from "@/lib/validation";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { MemberTable } from "@/components/admin/member-table";

export const metadata: Metadata = { title: "Members" };

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireAdminPage();
  const query = await searchParams;
  const { page, pageSize } = paginationSchema.parse({ page: query.page, pageSize: 25 });
  const search = query.q?.trim();
  const status = query.status === "active" || query.status === "suspended" ? query.status : "";
  const where = and(search ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined, status ? eq(users.status, status) : undefined);
  const [total, members] = await Promise.all([
    db.select({ value: count() }).from(users).where(where),
    db.select({ id: users.id, name: users.name, email: users.email, status: users.status, createdAt: users.createdAt, lastActiveAt: users.lastActiveAt, timezone: users.timezone })
      .from(users).where(where).orderBy(desc(users.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
  ]);
  return <PageContainer><PageHeader eyebrow="Account operations" title="Members" icon={Users} description="Search accounts, manage access, and open the complete member workspace." /><MemberTable members={members} total={Number(total[0]?.value ?? 0)} page={page} pageSize={pageSize} search={search} status={status} /></PageContainer>;
}
