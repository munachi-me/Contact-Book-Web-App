import Link from "next/link";
import { Check, Clock3, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { PLAN_LIST, type PlanDefinition, type PlanFeature, type SubscriptionPlanId } from "@/lib/subscriptions/plans";

const quotaRows = [
  { key: "contacts", label: "Contacts" },
  { key: "groups", label: "Groups" },
  { key: "companies", label: "Companies" },
  { key: "activeSharingRelationships", label: "Active shares" },
  { key: "pendingInvitations", label: "Pending invites" },
  { key: "csvImportsPerMonth", label: "CSV / month" },
  { key: "vcardImportsPerMonth", label: "vCard / month" },
] as const;

const featureLabels: Record<PlanFeature, string> = {
  contactPhotos: "Contact photos",
  memberProfilePhoto: "Profile photo",
  sharing: "Contact sharing",
  csvImport: "CSV import",
  vcardImport: "vCard import",
  exports: "CSV & vCard export",
  birthdayReminders: "Birthday reminders",
  searchFiltering: "Search and filtering",
  contactNotes: "Contact notes",
  groupManagement: "Group management",
  companyManagement: "Company management",
  advancedOrganization: "Advanced organization",
  prioritySupport: "Priority support",
};

export function PlanQuotaGrid({ plan, compact = false }: { plan: PlanDefinition; compact?: boolean }) {
  const limits = plan.limits ?? plan.plannedLimits;
  if (!limits) return null;
  return (
    <div className={cn("grid gap-x-4 gap-y-1.5", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-1")}>
      {quotaRows.map((row) => (
        <div key={row.key} className="flex items-baseline justify-between gap-2 border-b border-line/70 pb-1.5 last:border-0">
          <span className="text-[11px] text-ink-muted">{row.label}</span>
          <span className="tabular text-[11.5px] font-medium text-ink">{limits[row.key].toLocaleString("en-US")}</span>
        </div>
      ))}
      <div className="col-span-2 flex items-baseline justify-between gap-2 pt-1">
        <span className="text-[11px] text-ink-muted">Storage</span>
        <span className="text-[11.5px] font-medium text-ink">{plan.storageLimitLabel}</span>
      </div>
    </div>
  );
}

export function PlanCard({
  plan,
  currentPlan,
  mode = "public",
  featured = false,
}: {
  plan: PlanDefinition;
  currentPlan?: SubscriptionPlanId;
  mode?: "public" | "member";
  featured?: boolean;
}) {
  const current = currentPlan === plan.id;
  const available = plan.availability === "available";
  return (
    <Card
      className={cn(
        "relative flex h-full flex-col overflow-hidden",
        featured ? "border-brand/40 shadow-[0_16px_40px_-24px_color-mix(in_srgb,var(--brand)_45%,transparent)]" : "",
      )}
    >
      {featured ? <div className="absolute inset-x-0 top-0 h-0.5 bg-brand" /> : null}
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">{plan.name}</h3>
              {current ? <Badge variant="success">Current</Badge> : null}
            </div>
            <p className="mt-0.5 text-[11.5px] text-ink-muted">{plan.tagline}</p>
          </div>
          {!available ? (
            <Badge variant="warning"><Clock3 size={10} /> Coming soon</Badge>
          ) : featured ? (
            <Badge variant="brand">Available</Badge>
          ) : null}
        </div>

        <div className="border-y border-line py-3">
          {available ? (
            <p className="flex items-baseline gap-1.5">
              <span className="text-[28px] font-semibold tracking-[-0.04em] text-ink">{plan.priceDisplay}</span>
              <span className="text-[11px] text-ink-muted">{plan.priceLabel}</span>
            </p>
          ) : (
            <p className="text-[18px] font-semibold tracking-[-0.02em] text-ink">Pricing coming soon</p>
          )}
          <p className="mt-0.5 text-[10.5px] text-ink-muted">{plan.priceNote}</p>
        </div>

        <PlanQuotaGrid plan={plan} compact />
        {plan.plannedLimitsIndicative ? (
          <p className="rounded border border-warning/20 bg-warning-soft px-2 py-1.5 text-[10px] leading-4 text-warning">
            Indicative limits only. Final quotas and pricing are not set.
          </p>
        ) : null}

        <ul className="space-y-1.5">
          {plan.includedFeatures.map((feature) => (
            <li key={feature} className="flex items-start gap-1.5 text-[11.5px] leading-4 text-ink-soft">
              <Check size={12} className="mt-0.5 shrink-0 text-brand-ink" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto border-t border-line p-4 pt-3">
        {mode === "member" ? (
          current ? (
            <Button asChild variant="secondary" size="sm" className="w-full">
              <Link href="#usage">View your usage</Link>
            </Button>
          ) : available ? (
            <Button variant="secondary" size="sm" className="w-full" disabled>Assigned automatically</Button>
          ) : (
            <Button variant="secondary" size="sm" className="w-full" disabled>Not available yet</Button>
          )
        ) : available ? (
          <Button asChild size="sm" className="w-full">
            <Link href="/register">Start free</Link>
          </Button>
        ) : (
          <Button variant="secondary" size="sm" className="w-full" disabled>Coming soon</Button>
        )}
      </div>
    </Card>
  );
}

export function PricingCards({
  currentPlan,
  mode = "public",
  className,
  plans = PLAN_LIST,
}: {
  currentPlan?: SubscriptionPlanId;
  mode?: "public" | "member";
  className?: string;
  plans?: PlanDefinition[];
}) {
  return (
    <div className={cn("grid gap-4 lg:grid-cols-3", className)}>
      {plans.map((plan) => (
        <PlanCard key={plan.id} plan={plan} currentPlan={currentPlan} mode={mode} featured={plan.id === "free"} />
      ))}
    </div>
  );
}

export function PlanComparisonTable({ currentPlan, plans = PLAN_LIST }: { currentPlan?: SubscriptionPlanId; plans?: PlanDefinition[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-xs">
      <div className="table-scroll">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface-2/50">
              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">What&apos;s included</th>
              {plans.map((plan) => (
                <th key={plan.id} className="px-4 py-3 text-[12px] font-semibold text-ink">
                  <span className="flex items-center gap-1.5">
                    {plan.name}
                    {currentPlan === plan.id ? <Badge variant="success">Current</Badge> : null}
                    {plan.availability === "coming-soon" ? <Badge variant="warning">Soon</Badge> : null}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(featureLabels) as PlanFeature[]).map((feature) => (
              <tr key={feature} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5 text-[12px] text-ink-soft">{featureLabels[feature]}</td>
                {plans.map((plan) => {
                  const enabled = plan.featurePermissions[feature];
                  return (
                    <td key={plan.id} className="px-4 py-2.5">
                      {enabled ? <Check size={14} className="text-brand-ink" aria-label="Included" /> : <Minus size={14} className="text-ink-muted/60" aria-label="Not included" />}
                    </td>
                  );
                })}
              </tr>
            ))}
            {quotaRows.map((row) => (
              <tr key={row.key} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5 text-[12px] text-ink-soft">{row.label}</td>
                {plans.map((plan) => {
                  const limits = plan.limits ?? plan.plannedLimits;
                  return (
                    <td key={plan.id} className="px-4 py-2.5 text-[12px] tabular text-ink">
                      {limits ? limits[row.key].toLocaleString("en-US") : "—"}
                      {plan.plannedLimitsIndicative ? <span className="ml-1 text-[9.5px] text-warning">indicative</span> : null}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="px-4 py-2.5 text-[12px] text-ink-soft">Storage</td>
              {plans.map((plan) => (
                <td key={plan.id} className="px-4 py-2.5 text-[12px] text-ink">
                  {plan.storageLimitLabel}
                  {plan.storageLimitIndicative && !/planned/i.test(plan.storageLimitLabel) ? <span className="ml-1 text-[9.5px] text-warning">planned</span> : null}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
