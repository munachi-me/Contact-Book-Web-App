import Link from "next/link";
import { ArrowUpRight, CircleAlert, ImageIcon, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { QUOTA_LABELS, type PlanDefinition, type QuotaResource } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";
import { cn } from "@/lib/cn";

const formatNumber = new Intl.NumberFormat("en-US");

function toneFor(value: number, limit: number): "brand" | "warning" | "danger" {
  if (limit <= 0) return "danger";
  const ratio = value / limit;
  if (ratio >= 1) return "danger";
  if (ratio >= 0.8) return "warning";
  return "brand";
}

function imageLimitLabel(plan: PlanDefinition) {
  return `${Math.round(plan.limits.imageUploadBytes / 1024 ** 2)} MB`;
}

export function UsageMeter({
  label,
  value,
  limit,
  caption,
  replaceable = false,
  className,
}: {
  label: string;
  value: number;
  limit: number;
  caption?: string;
  replaceable?: boolean;
  className?: string;
}) {
  const unavailable = limit <= 0;
  const reached = !unavailable && value >= limit && !replaceable;
  const tone = reached || unavailable ? "danger" : toneFor(value, limit);
  const percentage = limit === 0 ? 0 : Math.min(100, Math.round((value / limit) * 100));
  return (
    <div className={cn("rounded-md border border-line bg-surface p-3", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] font-medium text-ink-soft">{label}</span>
        <span className={cn("tabular text-[11px]", reached || unavailable ? "font-semibold text-danger" : "text-ink-muted")}>
          {unavailable ? "Unavailable" : <>{formatNumber.format(value)} <span className="font-normal text-ink-muted/70">/ {formatNumber.format(limit)}</span></>}
        </span>
      </div>
      <Progress value={unavailable ? 0 : value} max={Math.max(1, limit)} tone={tone} label={`${label} usage`} className="mt-2 h-1" />
      <p className="mt-1.5 text-[10px] text-ink-muted">{unavailable ? "This resource is disabled on your current plan." : caption ?? `${percentage}% used`}</p>
    </div>
  );
}

export function UsageMeters({ usage, plan }: { usage: MemberUsage; plan: PlanDefinition }) {
  const meters = [
    { key: "contacts", label: "Contacts", value: usage.contacts, limit: plan.limits.contacts },
    { key: "groups", label: "Groups", value: usage.groups, limit: plan.limits.groups },
    { key: "companies", label: "Companies", value: usage.companies, limit: plan.limits.companies },
    { key: "activeSharingRelationships", label: "Active sharing", value: usage.activeSharingRelationships, limit: plan.limits.activeSharingRelationships },
    { key: "pendingInvitations", label: "Pending invitations", value: usage.pendingInvitations, limit: plan.limits.pendingInvitations },
    { key: "csvImportsPerMonth", label: "CSV imports this month", value: usage.csvImportsPerMonth, limit: plan.limits.csvImportsPerMonth },
    { key: "vcardImportsPerMonth", label: "vCard imports this month", value: usage.vcardImportsPerMonth, limit: plan.limits.vcardImportsPerMonth },
    { key: "profilePictures", label: "Profile photo", value: usage.profilePictures, limit: plan.limits.profilePictures, caption: "One private photo; replacing it is allowed.", replaceable: true },
  ];
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
      {meters.map((meter) => (
        <UsageMeter
          key={meter.key}
          label={meter.label}
          value={meter.value}
          limit={meter.limit}
          caption={"caption" in meter ? meter.caption : undefined}
          replaceable={"replaceable" in meter ? meter.replaceable : undefined}
        />
      ))}
      <div className="rounded-md border border-line bg-surface p-3">
        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft"><ImageIcon size={13} className="text-ink-muted" /> Stored images</div>
        <p className="mt-1.5 tabular text-[13px] font-semibold text-ink">{formatNumber.format(usage.storedImages)}</p>
        <p className="mt-1 text-[10px] leading-4 text-ink-muted">JPEG, PNG, or WebP up to {imageLimitLabel(plan)} each. Contact photos have no separate count quota.</p>
      </div>
    </div>
  );
}

export function MemberUsageCard({ usage, plan, compact = false }: { usage: MemberUsage; plan: PlanDefinition; compact?: boolean }) {
  const primary = [
    { key: "contacts" as const, label: "Contacts", value: usage.contacts, limit: plan.limits.contacts },
    { key: "groups" as const, label: "Groups", value: usage.groups, limit: plan.limits.groups },
    { key: "companies" as const, label: "Companies", value: usage.companies, limit: plan.limits.companies },
    { key: "activeSharingRelationships" as const, label: "Sharing", value: usage.activeSharingRelationships, limit: plan.limits.activeSharingRelationships },
  ];
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink"><ShieldCheck size={15} /></span>
          <div>
            <p className="text-[12px] font-semibold text-ink">{plan.name} plan &amp; usage</p>
            <p className="mt-0.5 text-[10.5px] text-ink-muted">Limits reset monthly for imports.</p>
          </div>
        </div>
        <Link href="/settings/plan" className="inline-flex items-center gap-0.5 text-[11px] font-medium text-brand-ink hover:underline">Plans <ArrowUpRight size={12} /></Link>
      </div>
      <div className={cn("mt-3.5 grid gap-2.5", compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4")}>
        {primary.map((item) => {
          const reached = item.limit <= 0 || item.value >= item.limit;
          return (
            <div key={item.key}>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[10.5px] text-ink-muted">{item.label}</span>
                <span className={cn("tabular text-[10.5px] font-medium", reached ? "text-danger" : "text-ink")}>{formatNumber.format(item.value)}/{formatNumber.format(item.limit)}</span>
              </div>
              <Progress value={item.value} max={Math.max(1, item.limit)} tone={reached ? "danger" : toneFor(item.value, item.limit)} className="mt-1.5 h-1" label={`${item.label} usage`} />
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2.5 text-[10px] text-ink-muted">
        <span>CSV {usage.csvImportsPerMonth}/{plan.limits.csvImportsPerMonth} this month</span>
        <span>vCard {usage.vcardImportsPerMonth}/{plan.limits.vcardImportsPerMonth} this month</span>
        <span>{usage.storedImages} stored image{usage.storedImages === 1 ? "" : "s"}</span>
      </div>
    </Card>
  );
}

export function ResourceLimitNotice({ resource, current, limit, planName = "Free" }: { resource: Extract<QuotaResource, "contacts" | "groups" | "companies">; current: number; limit: number; planName?: string }) {
  const label = QUOTA_LABELS[resource];
  const resourceName = label.charAt(0).toUpperCase() + label.slice(1);
  return (
    <Alert
      tone="warning"
      icon={CircleAlert}
      title={`You've reached your ${planName} ${resourceName.toLowerCase()} limit`}
      action={<Button asChild variant="secondary" size="sm"><Link href="/settings/plan">View plans <ArrowUpRight size={12} /></Link></Button>}
    >
      You&apos;re using {current} of {limit}. Existing records remain available to view, edit, export, and delete. New {label} are paused
      until you free up capacity or a higher plan becomes available.
    </Alert>
  );
}
