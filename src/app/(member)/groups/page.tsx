import Link from "next/link";
import { UsersRound, ArrowUpRight, ContactRound } from "lucide-react";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { GroupCreateForm } from "@/components/member/group-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { FREE_PLAN_LIMITS } from "@/lib/subscriptions/plans";

const colorClass: Record<string, string> = { blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300", violet: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300", emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300", amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300", rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300", slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" };

export default async function GroupsPage() {
  const member = await requireMember();
  const rows = await db.select({ id: groups.id, name: groups.name, description: groups.description, color: groups.color, icon: groups.icon, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) })
    .from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, member.id)).groupBy(groups.id).orderBy(groups.name);
  return <PageContainer><PageHeader eyebrow="Organize" title="Groups" icon={UsersRound} description="Bring contacts together and share a group when it makes sense." /><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
    <div>{rows.length ? <div className="grid gap-3 sm:grid-cols-2">{rows.map((group) => <Link key={group.id} href={`/groups/${group.id}`} className="group"><Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]"><div className="flex items-start justify-between gap-3"><span className={`flex size-11 items-center justify-center rounded-2xl ${colorClass[group.color] || colorClass.blue}`}><UsersRound size={19} /></span><ArrowUpRight size={16} className="text-[var(--muted)] transition group-hover:text-[var(--accent)]" /></div><h2 className="mt-4 text-sm font-semibold">{group.name}</h2><p className="mt-1 min-h-5 text-xs text-[var(--muted)]">{group.description || "No description"}</p><div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3 text-[10px] text-[var(--muted)]"><ContactRound size={13} />{group.contactCount} {group.contactCount === 1 ? "contact" : "contacts"}</div></Card></Link>)}</div> : <EmptyState icon={UsersRound} title="Start a group" description="Create a group for close friends, colleagues, or any collection that makes sense to you." />}</div>
    {rows.length >= FREE_PLAN_LIMITS.groups ? <ResourceLimitNotice resource="groups" current={rows.length} limit={FREE_PLAN_LIMITS.groups} /> : <GroupCreateForm />}
  </div></PageContainer>;
}
