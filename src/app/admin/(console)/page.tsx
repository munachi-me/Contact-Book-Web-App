import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, BriefcaseBusiness, ContactRound, Download, FileInput, ImageIcon, ShieldCheck, Sparkles, UserCheck, UserX, Users, UsersRound } from "lucide-react";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminAuditLogs, companies, contacts, groups, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Panel } from "@/components/ui/panel";
import { Progress } from "@/components/ui/progress";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";
import { adminActionLabel } from "@/lib/activity";

const numberFormat = new Intl.NumberFormat("en-US");
const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

export default async function AdminDashboardPage() {
  await requireAdminPage();
  const [userCount, active, suspended, totalContacts, totalGroups, totalCompanies, registrations, actions, overview] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(users).where(eq(users.status, "active")),
    db.select({ value: count() }).from(users).where(eq(users.status, "suspended")),
    db.select({ value: count() }).from(contacts),
    db.select({ value: count() }).from(groups),
    db.select({ value: count() }).from(companies),
    db.select({ id: users.id, name: users.name, email: users.email, status: users.status, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(6),
    db.select().from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(7),
    getAdminSubscriptionOverview(),
  ]);

  const totalUsers = Number(userCount[0]?.value ?? 0);
  const activeUsers = Number(active[0]?.value ?? 0);
  const suspendedUsers = Number(suspended[0]?.value ?? 0);
  const paidMembers = overview.planCounts.plus + overview.planCounts.pro;
  const stats = [
    { label: "Total users", value: totalUsers, icon: Users, hint: `${activeUsers} active · ${suspendedUsers} suspended`, href: "/admin/users" },
    { label: "Free users", value: overview.planCounts.free, icon: UserCheck, hint: "Assigned automatically", href: "/admin/users?plan=free" },
    { label: "Paid users", value: paidMembers, icon: Sparkles, hint: "Plus and Pro are not purchasable", href: "/admin/subscriptions" },
    { label: "Suspended", value: suspendedUsers, icon: UserX, hint: "Contact Book access blocked", href: "/admin/users?status=suspended" },
    { label: "Contacts", value: Number(totalContacts[0]?.value ?? 0), icon: ContactRound, hint: "Across every user account", href: "/admin/contacts" },
    { label: "Groups", value: Number(totalGroups[0]?.value ?? 0), icon: UsersRound, hint: "User-owned collections", href: "/admin/groups" },
    { label: "Companies", value: Number(totalCompanies[0]?.value ?? 0), icon: BriefcaseBusiness, hint: "Organization records", href: "/admin/companies" },
    { label: "Stored images", value: overview.totals.storedImages, icon: ImageIcon, hint: "Private S3-compatible objects", href: "/admin/subscriptions" },
    { label: "Imported this month", value: overview.totals.importedContactsThisMonth, icon: FileInput, hint: `${overview.totals.csvImportsThisMonth} CSV · ${overview.totals.vcardImportsThisMonth} vCard batches`, href: "/admin/activity" },
    { label: "Exports this month", value: overview.totals.exportsThisMonth, icon: Download, hint: `${overview.totals.backupsThisMonth} backup downloads or restores`, href: "/admin/activity" },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Platform overview"
        title="Operations overview"
        description="A measured view of users, resources, plan usage, and administrative activity."
        actions={<Badge variant="brand"><ShieldCheck size={11} /> Environment administrator</Badge>}
      />

      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, hint, href }) => (
          <Link key={label} href={href} className="group">
            <Card className="h-full p-4 transition-colors group-hover:border-line-strong">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-ink-muted">{label}</span>
                <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted transition group-hover:text-brand-ink"><Icon size={13} /></span>
              </div>
              <p className="mt-2.5 tabular text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink">{numberFormat.format(value)}</p>
              <p className="mt-1.5 truncate text-[10px] text-ink-muted">{hint}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Plan distribution" description="Real assignments only. No paid plan is generated or assumed." action={<Button asChild variant="ghost" size="xs"><Link href="/admin/plans">Configure <ArrowRight size={12} /></Link></Button>}>
          <div className="divide-y divide-line">
            {overview.planDefinitions.map((plan) => {
              const countValue = overview.planCounts[plan.id];
              const pct = totalUsers ? Math.round((countValue / totalUsers) * 100) : 0;
              return (
                <div key={plan.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-16 shrink-0 text-[11.5px] font-medium text-ink">{plan.name}</span>
                  <Progress value={countValue} max={Math.max(1, totalUsers)} className="flex-1" label={`${plan.name} users`} />
                  <span className="w-16 shrink-0 text-right tabular text-[11px] text-ink-muted">{countValue} · {pct}%</span>
                  <Badge variant={plan.availability === "available" ? "success" : "warning"} className="w-16 justify-center">{plan.availability === "available" ? "Live" : "Soon"}</Badge>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Limit watch" description="Free users approaching or at a resource limit." action={<Button asChild variant="ghost" size="xs"><Link href="/admin/subscriptions">Usage <ArrowRight size={12} /></Link></Button>}>
          <div className="divide-y divide-line">
            {[
              { label: "Contacts", near: overview.nearLimits.contacts, at: overview.atLimits.contacts },
              { label: "Groups", near: overview.nearLimits.groups, at: overview.atLimits.groups },
              { label: "Companies", near: overview.nearLimits.companies, at: overview.atLimits.companies },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-3 px-4 py-3">
                <span className="w-20 shrink-0 text-[11.5px] font-medium text-ink">{row.label}</span>
                <span className="flex-1 text-[10.5px] text-ink-muted">80% of each user&apos;s live plan limit</span>
                <Badge variant={row.near ? "warning" : "neutral"}>{row.near} near</Badge>
                <Badge variant={row.at ? "danger" : "neutral"}>{row.at} at limit</Badge>
              </div>
            ))}
            <div className="px-4 py-2.5 text-[10.5px] text-ink-muted">
              {numberFormat.format(overview.totals.activeSharingRelationships)} active shares · {numberFormat.format(overview.totals.pendingInvitations)} pending invitations
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel title="Recent registrations" description="Latest user accounts." action={<Button asChild variant="ghost" size="xs"><Link href="/admin/users">All users <ArrowRight size={12} /></Link></Button>} bodyClassName="divide-y divide-line">
          {registrations.length ? registrations.map((user) => (
            <div key={user.id} className="flex items-center gap-2.5 px-4 py-2.5">
              <Avatar name={user.name} size="sm" />
              <div className="min-w-0 flex-1">
                <Link href={`/admin/users/${user.id}`} className="block truncate text-[11.5px] font-medium text-ink hover:text-brand-ink">{user.name}</Link>
                <p className="truncate text-[10px] text-ink-muted">{user.email}</p>
              </div>
              <Badge variant={user.status === "active" ? "success" : "danger"} className="capitalize">{user.status}</Badge>
              <span className="hidden text-[10px] text-ink-muted sm:block">{dateFormat.format(user.createdAt)}</span>
              <ArrowUpRight size={12} className="text-ink-muted" />
            </div>
          )) : <p className="px-4 py-8 text-center text-[11.5px] text-ink-muted">No users yet.</p>}
        </Panel>

        <Panel title="Recent admin actions" description="Sensitive operations are recorded here." action={<Button asChild variant="ghost" size="xs"><Link href="/admin/activity">Audit log <ArrowRight size={12} /></Link></Button>} bodyClassName="divide-y divide-line">
          {actions.length ? actions.map((action) => (
            <div key={action.id} className="flex items-start gap-2.5 px-4 py-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Activity size={12} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-ink">{adminActionLabel(action.action)}</p>
                <p className="truncate text-[10px] text-ink-muted">{action.adminUsername} · audited</p>
              </div>
              <time className="shrink-0 text-[10px] text-ink-muted">{timeFormat.format(action.createdAt)}</time>
            </div>
          )) : <p className="px-4 py-8 text-center text-[11.5px] text-ink-muted">No administrative actions recorded yet.</p>}
        </Panel>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {[{ href: "/admin/users", label: "Manage users" }, { href: "/admin/plans", label: "Configure plans" }, { href: "/admin/subscriptions", label: "Subscriptions" }, { href: "/admin/sharing", label: "Review sharing" }, { href: "/admin/activity", label: "Open audit log" }, { href: "/admin/settings", label: "Admin settings" }].map((action) => (
          <Link key={action.href} href={action.href} className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink-soft transition hover:border-line-strong hover:text-ink">{action.label}</Link>
        ))}
      </div>
    </PageContainer>
  );
}
