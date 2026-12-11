import type { Metadata } from "next";
import { CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-guard";
import { getPlatformSettings, getPlanRecords, planRecordToDefinition } from "@/lib/subscriptions/plan-service";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { PlanEditor } from "@/components/admin/plan-editor";

export const metadata: Metadata = { title: "Plans · Admin" };

export default async function AdminPlansPage() {
  await requireAdminPage();
  const [settings, rows, overview] = await Promise.all([
    getPlatformSettings(),
    getPlanRecords(),
    getAdminSubscriptionOverview(),
  ]);
  const plans = rows.map((row) => planRecordToDefinition(row, settings.defaultPlan));
  const analyticsById = new Map(overview.planAnalytics.map((entry) => [entry.plan.id, entry]));

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Platform / Plans"
        title="Plans & entitlements"
        description="Configure server-enforced limits and feature access. Changes apply immediately without a redeployment."
        actions={<Badge variant="brand"><ShieldCheck size={11} /> Admin-only configuration</Badge>}
      />

      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {overview.planAnalytics.map((entry) => (
          <Card key={entry.plan.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">{entry.plan.name}</p>
                <p className="mt-1.5 tabular text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink">{entry.members}</p>
                <p className="mt-1 text-[10px] text-ink-muted">members · {entry.activeMembers} active</p>
              </div>
              <Badge variant={entry.plan.comingSoon ? "warning" : entry.plan.isActive ? "success" : "neutral"}>{entry.plan.comingSoon ? "Soon" : entry.plan.isActive ? "Active" : "Off"}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-ink-muted">{entry.contacts.toLocaleString("en-US")} contacts</span>
              <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-ink-muted">{entry.groups} groups</span>
              <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-ink-muted">{entry.companies} companies</span>
            </div>
          </Card>
        ))}
        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-ink-muted">Limit watch</p>
              <p className="mt-1.5 tabular text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink">{overview.totals.members}</p>
              <p className="mt-1 text-[10px] text-ink-muted">members evaluated against live plan limits</p>
            </div>
            <Sparkles size={15} className="text-warning" />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
            <span className="rounded border border-warning/20 bg-warning-soft px-1.5 py-0.5 text-warning">{overview.planAnalytics.reduce((sum, entry) => sum + entry.nearLimit, 0)} near</span>
            <span className="rounded border border-danger/20 bg-danger-soft px-1.5 py-0.5 text-danger">{overview.planAnalytics.reduce((sum, entry) => sum + entry.atLimit, 0)} at limit</span>
            <span className="rounded border border-danger/20 bg-danger-soft px-1.5 py-0.5 text-danger">{overview.planAnalytics.reduce((sum, entry) => sum + entry.exceeding, 0)} exceeding</span>
          </div>
        </Card>
      </div>

      <Alert tone="warning" icon={CreditCard} className="mb-4" title="No billing provider is connected">
        Paid plans remain Coming Soon on public and member-facing pages. Administrators can assign a plan manually as an explicit, audited entitlement override. This page never creates a payment, invoice, or fake subscription record.
      </Alert>

      <div className="space-y-4">
        {plans.map((plan) => (
          <PlanEditor
            key={`${plan.id}-${rows.find((row) => row.id === plan.id)?.updatedAt.getTime() ?? 0}`}
            plan={plan}
            analytics={analyticsById.get(plan.id) ?? {
              plan,
              members: 0,
              activeMembers: 0,
              contacts: 0,
              groups: 0,
              companies: 0,
              nearLimit: 0,
              atLimit: 0,
              exceeding: 0,
            }}
          />
        ))}
      </div>
    </PageContainer>
  );
}
