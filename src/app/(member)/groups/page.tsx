import Link from "next/link";
import { ArrowUpRight, ContactRound, UsersRound } from "lucide-react";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { GroupCreateForm } from "@/components/member/group-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { FREE_PLAN_LIMITS } from "@/lib/subscriptions/plans";

const colorClass: Record<string, string> = {
  blue: "bg-brand-soft text-brand",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

export default async function GroupsPage() {
  const member = await requireMember();
  const rows = await db.select({ id: groups.id, name: groups.name, description: groups.description, color: groups.color, icon: groups.icon, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) })
    .from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, member.id)).groupBy(groups.id).orderBy(groups.name);
  const atLimit = rows.length >= FREE_PLAN_LIMITS.groups;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Organize"
        title="Groups"
        description={`${rows.length} of ${FREE_PLAN_LIMITS.groups} groups used. Bring contacts together and share a group when it makes sense.`}
      />
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5">
        <span className="text-[11.5px] font-medium text-ink-soft">Group capacity</span>
        <Progress value={rows.length} max={FREE_PLAN_LIMITS.groups} className="max-w-40 flex-1" label="Groups usage" />
        <span className="tabular text-[11px] text-ink-muted">{rows.length}/{FREE_PLAN_LIMITS.groups}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {rows.length ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {rows.map((group) => (
                <Link key={group.id} href={`/groups/${group.id}`} className="group">
                  <Card className="h-full p-4 transition-colors group-hover:border-line-strong">
                    <div className="flex items-start justify-between gap-3">
                      <span className={`flex size-9 items-center justify-center rounded-lg ${colorClass[group.color] || colorClass.blue}`}><UsersRound size={17} /></span>
                      <ArrowUpRight size={14} className="text-ink-muted transition group-hover:text-brand" />
                    </div>
                    <h2 className="mt-3 truncate text-[13px] font-semibold text-ink">{group.name}</h2>
                    <p className="mt-0.5 line-clamp-2 min-h-8 text-[11.5px] leading-4 text-ink-muted">{group.description || "No description yet."}</p>
                    <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                      <span className="flex items-center gap-1.5 text-[10.5px] text-ink-muted"><ContactRound size={12} />{group.contactCount} {group.contactCount === 1 ? "contact" : "contacts"}</span>
                      <Badge variant="outline">{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(group.createdAt)}</Badge>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={UsersRound} title="Start a group" description="Create a group for close friends, colleagues, or any collection that makes sense to you." />
          )}
        </div>
        {atLimit ? <ResourceLimitNotice resource="groups" current={rows.length} limit={FREE_PLAN_LIMITS.groups} /> : <GroupCreateForm />}
      </div>
    </PageContainer>
  );
}
