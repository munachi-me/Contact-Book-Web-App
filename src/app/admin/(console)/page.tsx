import Link from "next/link";
import { Activity, ArrowRight, BriefcaseBusiness, ContactRound, Share2, ShieldCheck, Sparkles, Users, UsersRound } from "lucide-react";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminAuditLogs, companies, contactShares, contacts, groupShares, groups, shareInvitations, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";

const numberFormat = new Intl.NumberFormat("en-US");

export default async function AdminDashboardPage() {
  await requireAdminPage();
  const [members, active, suspended, totalContacts, totalGroups, totalCompanies, contactShareCount, groupShareCount, pendingInvites, registrations, actions, subscriptionOverview] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(users).where(eq(users.status, "active")),
    db.select({ value: count() }).from(users).where(eq(users.status, "suspended")),
    db.select({ value: count() }).from(contacts),
    db.select({ value: count() }).from(groups),
    db.select({ value: count() }).from(companies),
    db.select({ value: count() }).from(contactShares),
    db.select({ value: count() }).from(groupShares),
    db.select({ value: count() }).from(shareInvitations).where(eq(shareInvitations.status, "pending")),
    db.select({ id: users.id, name: users.name, email: users.email, status: users.status, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(6),
    db.select().from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(7),
    getAdminSubscriptionOverview(),
  ]);
  const stats = [
    { label: "Total members", value: members[0]?.value ?? 0, icon: Users, hint: `${numberFormat.format(active[0]?.value ?? 0)} active · ${numberFormat.format(suspended[0]?.value ?? 0)} suspended`, tone: "blue" },
    { label: "Contacts", value: totalContacts[0]?.value ?? 0, icon: ContactRound, hint: "Across every member account", tone: "violet" },
    { label: "Groups", value: totalGroups[0]?.value ?? 0, icon: UsersRound, hint: "Member-owned collections", tone: "green" },
    { label: "Companies", value: totalCompanies[0]?.value ?? 0, icon: BriefcaseBusiness, hint: `${numberFormat.format((contactShareCount[0]?.value ?? 0) + (groupShareCount[0]?.value ?? 0))} active shares`, tone: "amber" },
    { label: "Pending invitations", value: pendingInvites[0]?.value ?? 0, icon: Share2, hint: "Waiting for a member response", tone: "rose" },
  ];
  return <PageContainer>
    <PageHeader eyebrow="Platform overview" title="Good day, admin" description="A clear view of the people and activity across Contact Book." actions={<Badge variant="blue"><ShieldCheck size={13} className="mr-1.5" /> Environment administrator</Badge>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {stats.map(({ label, value, icon: Icon, hint, tone }) => <Card key={label} className="stat-card p-5">
        <div className="flex items-start justify-between"><span className="text-xs font-semibold text-[var(--muted)]">{label}</span><span className={`flex size-9 items-center justify-center rounded-xl ${tone === "blue" ? "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300" : tone === "violet" ? "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300" : tone === "green" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" : tone === "amber" ? "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300" : "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"}`}><Icon size={17} /></span></div>
        <p className="mt-4 text-3xl font-bold tracking-tight">{numberFormat.format(value)}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{hint}</p>
      </Card>)}
    </div>
    <Card className="mt-5 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Sparkles size={17} /></span><div><h2 className="text-xs font-semibold">Plans & usage</h2><p className="mt-1 text-[10px] text-[var(--muted)]">{numberFormat.format(subscriptionOverview.planCounts.free)} Free · {numberFormat.format(subscriptionOverview.planCounts.plus)} Plus · {numberFormat.format(subscriptionOverview.planCounts.pro)} Pro</p></div></div><Link href="/admin/subscriptions" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">View platform usage <ArrowRight size={13} /></Link></div></Card>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="text-sm font-semibold">Recent registrations</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Latest member accounts</p></div><Link href="/admin/members" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">All members <ArrowRight size={13} /></Link></div>
        {registrations.length ? <div className="divide-y divide-[var(--border)]">{registrations.map((member) => <div key={member.id} className="flex items-center gap-3 px-5 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)]">{member.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
          <div className="min-w-0 flex-1"><Link href={`/admin/members/${member.id}`} className="block truncate text-xs font-semibold hover:text-[var(--accent)]">{member.name}</Link><p className="truncate text-[10px] text-[var(--muted)]">{member.email}</p></div>
          <div className="text-right"><Badge variant={member.status === "active" ? "green" : "red"}>{member.status}</Badge><p className="mt-1 text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(member.createdAt)}</p></div>
        </div>)}</div> : <div className="p-8 text-center text-sm text-[var(--muted)]">No members yet.</div>}
      </Card>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="text-sm font-semibold">Recent admin actions</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Sensitive operations are recorded here</p></div><Link href="/admin/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">Audit log <ArrowRight size={13} /></Link></div>
        {actions.length ? <div className="divide-y divide-[var(--border)]">{actions.map((action) => <div key={action.id} className="flex items-start gap-3 px-5 py-3.5"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--muted)]"><Activity size={15} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{action.action.replaceAll(".", " ").replaceAll("_", " ")}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{action.adminUsername} · {action.resourceType}{action.resourceId ? ` · ${action.resourceId.slice(0, 8)}` : ""}</p></div><time className="shrink-0 text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(action.createdAt)}</time></div>)}</div> : <div className="p-8 text-center text-sm text-[var(--muted)]">No administrative actions recorded yet.</div>}
      </Card>
    </div>
    <div className="mt-5 flex flex-wrap gap-2">{[{ href: "/admin/members", label: "Manage members" }, { href: "/admin/contacts", label: "Inspect contacts" }, { href: "/admin/sharing", label: "Review sharing" }, { href: "/admin/activity", label: "Open audit log" }].map((action) => <Link key={action.href} href={action.href} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]">{action.label}</Link>)}</div>
  </PageContainer>;
}
