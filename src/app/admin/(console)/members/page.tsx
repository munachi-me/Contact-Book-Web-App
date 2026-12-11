import type { Metadata } from "next";
import { count, desc, eq, ilike, or, and, sql } from "drizzle-orm";
import { Users } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { paginationSchema } from "@/lib/validation";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { MemberTable } from "@/components/admin/member-table";
import { getMemberUsageByIds } from "@/lib/subscriptions/usage";
import { getPlanDefinitions } from "@/lib/subscriptions/plan-service";

export const metadata: Metadata = { title: "Members" };

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; plan?: string; usage?: string; page?: string }> }) {
  await requireAdminPage();
  const query = await searchParams;
  const { page, pageSize } = paginationSchema.parse({ page: query.page, pageSize: 25 });
  const search = query.q?.trim();
  const status = query.status === "active" || query.status === "suspended" ? query.status : "";
  const plan = query.plan === "free" || query.plan === "plus" || query.plan === "pro" ? query.plan : "";
  const usageLevel = query.usage === "near" || query.usage === "at" ? query.usage : "";

  const contactCount = sql`(select count(*) from contacts where contacts.owner_id = ${users.id})`;
  const groupCount = sql`(select count(*) from groups where groups.owner_id = ${users.id})`;
  const companyCount = sql`(select count(*) from companies where companies.owner_id = ${users.id})`;
  const planLimit = (resource: string) => sql`coalesce((select (limits->>${resource})::int from plans where plans.id = ${users.subscriptionPlan}), 0)`;
  const atLimit = or(
    sql`${contactCount} >= ${planLimit("contacts")}`,
    sql`${groupCount} >= ${planLimit("groups")}`,
    sql`${companyCount} >= ${planLimit("companies")}`,
  );
  const nearLimit = and(
    sql`not (${atLimit})`,
    or(
      sql`${contactCount} >= ceil(${planLimit("contacts")} * 0.8)`,
      sql`${groupCount} >= ceil(${planLimit("groups")} * 0.8)`,
      sql`${companyCount} >= ceil(${planLimit("companies")} * 0.8)`,
    ),
  );
  const usageFilter = usageLevel === "near" ? nearLimit : usageLevel === "at" ? atLimit : undefined;

  const where = and(
    search ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined,
    status ? eq(users.status, status) : undefined,
    plan ? eq(users.subscriptionPlan, plan) : undefined,
    usageFilter ?? undefined,
  );
  const [total, members] = await Promise.all([
    db.select({ value: count() }).from(users).where(where),
    db.select({ id: users.id, name: users.name, email: users.email, status: users.status, subscriptionPlan: users.subscriptionPlan, createdAt: users.createdAt, lastActiveAt: users.lastActiveAt, timezone: users.timezone })
      .from(users).where(where).orderBy(desc(users.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
  ]);
  const [usageByMember, planDefinitions] = await Promise.all([
    getMemberUsageByIds(members.map((member) => member.id)),
    getPlanDefinitions(),
  ]);
  const planById = new Map(planDefinitions.map((plan) => [plan.id, plan]));
  const membersWithUsage = members.map((member) => {
    const plan = planById.get(member.subscriptionPlan) ?? planById.get("free")!;
    return { ...member, usage: usageByMember[member.id], limits: plan.limits, planName: plan.name };
  });
  return <PageContainer><PageHeader eyebrow="Account operations" title="Members" icon={Users} description="Search accounts, manage access, review plan usage, and open the complete member workspace." /><MemberTable members={membersWithUsage} total={Number(total[0]?.value ?? 0)} page={page} pageSize={pageSize} search={search} status={status} plan={plan} usage={usageLevel} /></PageContainer>;
}
