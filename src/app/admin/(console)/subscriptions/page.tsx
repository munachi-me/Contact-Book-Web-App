import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowRight, BriefcaseBusiness, ContactRound, FileInput, Share2, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";
import { PLAN_CATALOG, type SubscriptionPlanId } from "@/lib/subscriptions/plans";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Plans & usage · Admin" };

const numberFormat = new Intl.NumberFormat("en-US");
const planIds: SubscriptionPlanId[] = ["free", "plus", "pro"];

export default async function AdminSubscriptionsPage() {
  const admin = await requireAdminPage();
  const overview = await getAdminSubscriptionOverview();
  await recordAdminAction({ adminUsername: admin.username, action: "subscriptions.overview_viewed", resourceType: "subscription_overview", metadata: { members: overview.totals.members } });

  const usageStats = [
    { label: "Contacts", value: overview.totals.contacts, icon: ContactRound },
    { label: "Groups", value: overview.totals.groups, icon: UsersRound },
    { label: "Companies", value: overview.totals.companies, icon: BriefcaseBusiness },
    { label: "Active shares", value: overview.totals.activeSharingRelationships, icon: Share2 },
    { label: "Pending invites", value: overview.totals.pendingInvitations, icon: Activity },
    { label: "CSV imports this month", value: overview.totals.csvImportsThisMonth, icon: FileInput },
    { label: "vCard imports this month", value: overview.totals.vcardImportsThisMonth, icon: FileInput },
  ];

  return <PageContainer>
    <PageHeader eyebrow="Commercial operations" title="Plans & usage" icon={Sparkles} description="Review real plan assignments, platform-wide usage, and members approaching Free limits." actions={<Badge variant="blue"><ShieldCheck size={13} className="mr-1.5" />No billing provider connected</Badge>} />

    <section aria-labelledby="plan-counts-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 id="plan-counts-heading" className="text-sm font-semibold">Member plan assignments</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Counts reflect Contact Book records; no paid accounts are generated or assumed.</p></div><Link href="/admin/members" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">Manage members <ArrowRight size={13} /></Link></div>
      <div className="grid gap-3 md:grid-cols-3">
        {planIds.map((planId) => {
          const plan = PLAN_CATALOG[planId];
          const available = plan.availability === "available";
          return <Card key={plan.id} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold">{plan.name}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{available ? "Live plan" : "Planned tier"}</p></div><Badge variant={available ? "green" : "amber"}>{available ? "Available" : "Coming soon"}</Badge></div>
            <p className="mt-4 text-3xl font-bold tracking-tight">{numberFormat.format(overview.planCounts[planId])}</p><p className="mt-1 text-[10px] text-[var(--muted)]">member{overview.planCounts[planId] === 1 ? "" : "s"} assigned</p>
            <Link href={`/admin/members?plan=${planId}`} className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline">View {plan.name} members <ArrowRight size={12} /></Link>
          </Card>;
        })}
      </div>
    </section>

    <section className="mt-7" aria-labelledby="platform-usage-heading">
      <div className="mb-3"><h2 id="platform-usage-heading" className="text-sm font-semibold">Platform usage</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Current totals across {numberFormat.format(overview.totals.members)} member accounts. Import totals are successful batches in the current UTC month.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {usageStats.map(({ label, value, icon: Icon }) => <Card key={label} className="p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-[var(--muted)]">{label}</span><Icon size={15} className="text-[var(--accent)]" /></div><p className="mt-3 text-2xl font-bold tracking-tight">{numberFormat.format(value)}</p></Card>)}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {[{ label: "Contacts", count: overview.nearLimits.contacts }, { label: "Groups", count: overview.nearLimits.groups }, { label: "Companies", count: overview.nearLimits.companies }].map((item) => <Card key={item.label} className="flex items-center justify-between gap-3 p-4"><span className="text-xs text-[var(--muted)]">Free members at 80% or more of {item.label.toLowerCase()} allowance</span><Badge variant={item.count ? "amber" : "green"}>{numberFormat.format(item.count)}</Badge></Card>)}
      </div>
    </section>

    <Card className="mt-6 border-[color-mix(in_srgb,var(--accent)_25%,var(--border))] p-4 sm:p-5">
      <div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Sparkles size={17} /></span><div><h2 className="text-xs font-semibold">Subscription management is intentionally safe</h2><p className="mt-1 max-w-4xl text-[11px] leading-5 text-[var(--muted)]">Free is assigned by default. Plus and Pro have no final prices or enforceable paid quotas yet; this console cannot activate them, and no payment processing is configured. Admins can inspect each member’s usage and reset an account to Free with an audit record. Existing member data and permissions are not removed when a quota is reached.</p><Link href="/admin/members?plan=free" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline">Open Free plan members <ArrowRight size={12} /></Link></div></div>
    </Card>
  </PageContainer>;
}
