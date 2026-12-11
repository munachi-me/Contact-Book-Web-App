import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, ContactRound, FileInput, ImageIcon, Share2, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";
import { FREE_PLAN_LIMITS, PLAN_LIST } from "@/lib/subscriptions/plans";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Progress } from "@/components/ui/progress";
import { Alert } from "@/components/ui/alert";
import { PlanQuotaGrid } from "@/components/subscriptions/pricing";

export const metadata: Metadata = { title: "Subscriptions · Admin" };

const numberFormat = new Intl.NumberFormat("en-US");

export default async function AdminSubscriptionsPage() {
  const admin = await requireAdminPage();
  const overview = await getAdminSubscriptionOverview();
  await recordAdminAction({ adminUsername: admin.username, action: "subscriptions.overview_viewed", resourceType: "subscription_overview", metadata: { members: overview.totals.members } });

  const usageStats = [
    { label: "Contacts", value: overview.totals.contacts, icon: ContactRound },
    { label: "Groups", value: overview.totals.groups, icon: UsersRound },
    { label: "Companies", value: overview.totals.companies, icon: BriefcaseBusiness },
    { label: "Active shares", value: overview.totals.activeSharingRelationships, icon: Share2 },
    { label: "Pending invites", value: overview.totals.pendingInvitations, icon: ArrowUpRight },
    { label: "CSV imports", value: overview.totals.csvImportsThisMonth, icon: FileInput },
    { label: "vCard imports", value: overview.totals.vcardImportsThisMonth, icon: FileInput },
    { label: "Stored images", value: overview.totals.storedImages, icon: ImageIcon },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Commercial operations"
        title="Subscriptions"
        description="Review real plan assignments, platform-wide usage, and members approaching or reaching Free limits."
        actions={<Badge variant="brand"><ShieldCheck size={11} /> No billing provider connected</Badge>}
      />

      <div className="grid gap-2.5 md:grid-cols-3">
        {PLAN_LIST.map((plan) => {
          const countValue = overview.planCounts[plan.id];
          const pct = overview.totals.members ? Math.round((countValue / overview.totals.members) * 100) : 0;
          return (
            <Card key={plan.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-ink">{plan.name}</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-muted">{plan.tagline}</p>
                </div>
                <Badge variant={plan.availability === "available" ? "success" : "warning"}>{plan.availability === "available" ? "Live" : "Coming soon"}</Badge>
              </div>
              <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.04em] text-ink">{numberFormat.format(countValue)}</p>
              <p className="mt-1 text-[10.5px] text-ink-muted">member{countValue === 1 ? "" : "s"} assigned · {pct}%</p>
              <Progress value={countValue} max={Math.max(1, overview.totals.members)} className="mt-2.5" label={`${plan.name} members`} />
              <div className="mt-3 border-t border-line pt-3">
                <PlanQuotaGrid plan={plan} compact />
              </div>
              <Button asChild variant="secondary" size="xs" className="mt-3 w-full"><Link href={`/admin/members?plan=${plan.id}`}>View {plan.name} members <ArrowRight size={11} /></Link></Button>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel title="Platform usage" description={`Current totals across ${numberFormat.format(overview.totals.members)} member accounts. Import totals are successful batches in the current UTC month.`}>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {usageStats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="bg-surface p-3">
                <div className="flex items-center justify-between text-[10px] text-ink-muted"><span>{label}</span><Icon size={12} /></div>
                <p className="mt-1.5 tabular text-[18px] font-semibold tracking-[-0.03em] text-ink">{numberFormat.format(value)}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Limit watch" description="Free members approaching 80% or at a resource limit." bodyClassName="divide-y divide-line">
          {[
            { label: "Contacts", near: overview.nearLimits.contacts, at: overview.atLimits.contacts, limit: FREE_PLAN_LIMITS.contacts },
            { label: "Groups", near: overview.nearLimits.groups, at: overview.atLimits.groups, limit: FREE_PLAN_LIMITS.groups },
            { label: "Companies", near: overview.nearLimits.companies, at: overview.atLimits.companies, limit: FREE_PLAN_LIMITS.companies },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-2 px-4 py-3">
              <span className="flex-1 text-[11.5px] font-medium text-ink">{row.label}</span>
              <span className="text-[10px] text-ink-muted">limit {row.limit}</span>
              <Badge variant={row.near ? "warning" : "neutral"}>{row.near} near</Badge>
              <Badge variant={row.at ? "danger" : "neutral"}>{row.at} at</Badge>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 px-4 py-2.5">
            <Button asChild variant="secondary" size="xs"><Link href="/admin/members?usage=near">Near limit</Link></Button>
            <Button asChild variant="secondary" size="xs"><Link href="/admin/members?usage=at">At limit</Link></Button>
          </div>
        </Panel>
      </div>

      <Alert tone="warning" icon={Sparkles} className="mt-4" title="Subscription management is intentionally safe">
        Free is assigned by default. Plus and Pro have no final prices or enforceable paid quotas; this console cannot activate them, and no payment processing is configured. Paid-tier quotas shown here are indicative only. Admins can inspect usage and reset an account to Free with an audit record.
      </Alert>

      <div className="mt-4">
        <Panel title="Plan configuration" description="Centralized in src/lib/subscriptions/plans.ts. Paid limits are presentation-only and never enforced.">
          <div className="table-scroll">
            <table className="w-full min-w-[640px] text-left text-[11px]">
              <thead><tr className="border-b border-line bg-surface-2/50 text-[9.5px] uppercase tracking-[0.07em] text-ink-muted"><th className="px-4 py-2.5">Resource</th><th className="px-3 py-2.5">Free (enforced)</th><th className="px-3 py-2.5">Plus (indicative)</th><th className="px-3 py-2.5">Pro (indicative)</th></tr></thead>
              <tbody className="divide-y divide-line">
                {[
                  { label: "Contacts", key: "contacts" as const },
                  { label: "Groups", key: "groups" as const },
                  { label: "Companies", key: "companies" as const },
                  { label: "Active sharing", key: "activeSharingRelationships" as const },
                  { label: "Pending invitations", key: "pendingInvitations" as const },
                  { label: "CSV imports / month", key: "csvImportsPerMonth" as const },
                  { label: "vCard imports / month", key: "vcardImportsPerMonth" as const },
                ].map((row) => (
                  <tr key={row.key}>
                    <td className="px-4 py-2.5 text-ink-soft">{row.label}</td>
                    <td className="px-3 py-2.5 tabular font-medium text-ink">{FREE_PLAN_LIMITS[row.key].toLocaleString("en-US")}</td>
                    <td className="px-3 py-2.5 tabular text-ink-muted">{PLAN_LIST[1].plannedLimits?.[row.key].toLocaleString("en-US") ?? "—"} <span className="text-[9px] text-warning">ind.</span></td>
                    <td className="px-3 py-2.5 tabular text-ink-muted">{PLAN_LIST[2].plannedLimits?.[row.key].toLocaleString("en-US") ?? "—"} <span className="text-[9px] text-warning">ind.</span></td>
                  </tr>
                ))}
                <tr>
                  <td className="px-4 py-2.5 text-ink-soft">Storage</td>
                  <td className="px-3 py-2.5 text-ink">2 MB per image</td>
                  <td className="px-3 py-2.5 text-ink-muted">5 GB planned</td>
                  <td className="px-3 py-2.5 text-ink-muted">25 GB planned</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </PageContainer>
  );
}
