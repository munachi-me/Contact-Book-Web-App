import Link from "next/link";
import { ArrowRight, Check, Clock3, ShieldCheck, Sparkles, X } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Progress } from "@/components/ui/progress";
import { Alert } from "@/components/ui/alert";
import { UsageMeters } from "@/components/subscriptions/usage-components";
import { PlanComparisonTable, PricingCards } from "@/components/subscriptions/pricing";
import { FEATURE_LABELS, PLAN_FEATURES } from "@/lib/subscriptions/plans";
import { getPublicPlanDefinitions, getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";

const numberFormat = new Intl.NumberFormat("en-US");

export async function MemberPlanUsagePage() {
  const member = await requireMember();
  const [usage, plan, plans] = await Promise.all([
    getMemberUsage(member.id),
    getPlanDefinition(member.subscriptionPlan),
    getPublicPlanDefinitions(),
  ]);
  const resetDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(usage.resetsAt));
  const capacity = [
    { label: "Contacts", used: usage.contacts, limit: plan.limits.contacts },
    { label: "Groups", used: usage.groups, limit: plan.limits.groups },
    { label: "Companies", used: usage.companies, limit: plan.limits.companies },
    { label: "Active sharing", used: usage.activeSharingRelationships, limit: plan.limits.activeSharingRelationships },
    { label: "Pending invitations", used: usage.pendingInvitations, limit: plan.limits.pendingInvitations },
  ];
  const availableFeatures = PLAN_FEATURES.filter((feature) => plan.features[feature]);
  const restrictedFeatures = PLAN_FEATURES.filter((feature) => !plan.features[feature]);

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Plan & usage"
        title="Your plan, in plain sight."
        description="See what is included, how much room is left, and what is planned next. Your existing data stays yours at every limit."
        actions={<Badge variant="success"><ShieldCheck size={11} /> {plan.name} plan active</Badge>}
      />

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-muted">Current plan</p>
          <p className="mt-1.5 text-[18px] font-semibold tracking-[-0.02em] text-ink">{plan.name}</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">{plan.tagline} · {plan.priceDisplay} {plan.priceLabel ?? ""}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-muted">Status</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[18px] font-semibold tracking-[-0.02em] text-ink"><span className="size-2 rounded-full bg-success" /> Active</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">No renewal date. Free never expires.</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-muted">Monthly imports reset</p>
          <p className="mt-1.5 text-[18px] font-semibold tracking-[-0.02em] text-ink">{resetDate}</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">00:00 UTC · CSV and vCard counted separately.</p>
        </Card>
      </div>

      <section id="usage" className="mt-6 scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[13.5px] font-semibold text-ink">Current usage</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-muted">Quotas are enforced on the server before creation or invitation acceptance.</p>
          </div>
          <Link href="/dashboard" className="text-[11px] font-medium text-brand-ink hover:underline">Back to overview</Link>
        </div>
        <UsageMeters usage={usage} plan={plan} />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Remaining capacity" description={`What you can still add on ${plan.name}.`} bodyClassName="divide-y divide-line">
          {capacity.map((item) => {
            const remaining = Math.max(0, item.limit - item.used);
            const pct = item.limit <= 0 ? 0 : Math.min(100, Math.round((item.used / item.limit) * 100));
            return (
              <div key={item.label} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-28 shrink-0 text-[11.5px] text-ink-soft">{item.label}</span>
                <Progress value={item.used} max={Math.max(1, item.limit)} tone={item.limit <= 0 || item.used >= item.limit ? "danger" : item.used / item.limit >= 0.8 ? "warning" : "brand"} className="flex-1" label={`${item.label} remaining capacity`} />
                <span className="w-24 shrink-0 text-right tabular text-[10.5px] text-ink-muted">{numberFormat.format(remaining)} left · {pct}% used</span>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2.5 text-[10.5px] text-ink-muted">
            <span>CSV imports: {Math.max(0, plan.limits.csvImportsPerMonth - usage.csvImportsPerMonth)} left this month</span>
            <span>vCard imports: {Math.max(0, plan.limits.vcardImportsPerMonth - usage.vcardImportsPerMonth)} left this month</span>
            <span>Stored images: {usage.storedImages}</span>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel title={`Included on ${plan.name}`}>
            <div className="grid gap-2 p-4">
              {availableFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-2 text-[11.5px] text-ink-soft"><Check size={12} className="shrink-0 text-brand-ink" />{FEATURE_LABELS[feature]}</div>
              ))}
              <div className="mt-1 rounded-md border border-line bg-surface-2/50 px-2.5 py-2 text-[10.5px] leading-4 text-ink-muted">
                Up to {Math.round(plan.limits.imageUploadBytes / 1024 ** 2)} MB per image. {plan.limits.profilePictures} replaceable profile photo{plan.limits.profilePictures === 1 ? "" : "s"}.
              </div>
            </div>
          </Panel>
          {restrictedFeatures.length ? (
            <Panel title="Restricted on your plan">
              <div className="grid gap-2 p-4">
                {restrictedFeatures.map((feature) => (
                  <div key={feature} className="flex items-center gap-2 text-[11.5px] text-ink-muted"><X size={12} className="shrink-0 text-warning" />{FEATURE_LABELS[feature]}</div>
                ))}
              </div>
            </Panel>
          ) : null}
        </div>
      </div>

      <Alert tone="warning" icon={Clock3} className="mt-4" title="Plus and Pro are coming soon" action={<Button asChild variant="secondary" size="sm"><Link href="/pricing">Plan details <ArrowRight size={12} /></Link></Button>}>
        Paid plans cannot be purchased or activated yet. No payment provider is connected, and the quotas shown for paid tiers are indicative until billing is available.
      </Alert>

      <section className="mt-6">
        <div className="mb-3">
          <h2 className="text-[13.5px] font-semibold text-ink">Available and planned plans</h2>
          <p className="mt-0.5 text-[11.5px] text-ink-muted">Free is active today. Paid tiers are clearly marked and disabled.</p>
        </div>
        <PricingCards currentPlan={member.subscriptionPlan} mode="member" plans={plans} />
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-[13.5px] font-semibold text-ink">Compare every limit</h2>
          <Badge variant="neutral"><Sparkles size={10} /> Indicative paid quotas</Badge>
        </div>
        <PlanComparisonTable currentPlan={member.subscriptionPlan} plans={plans} />
      </section>
    </PageContainer>
  );
}
