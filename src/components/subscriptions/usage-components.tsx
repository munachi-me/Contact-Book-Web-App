import Link from "next/link";
import { ArrowUpRight, CircleAlert, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { FREE_PLAN_LIMITS, PLAN_CATALOG, QUOTA_LABELS, type QuotaResource, type SubscriptionPlanId } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";

const formatNumber = new Intl.NumberFormat("en-US");

export function UsageMeter({ label, value, limit, caption, replaceable = false }: { label: string; value: number; limit: number; caption?: string; replaceable?: boolean }) {
  const percentage = Math.min(100, limit === 0 ? 0 : Math.round((value / limit) * 100));
  const reached = value >= limit && !replaceable;
  return <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-semibold">{label}</span>
      <span className={`shrink-0 text-[11px] font-semibold ${reached ? "text-amber-700 dark:text-amber-300" : "text-[var(--muted)]"}`}>
        {formatNumber.format(value)} <span className="font-normal">/ {formatNumber.format(limit)}</span>
      </span>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]" role="progressbar" aria-label={`${label} usage`} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(value, limit)}>
      <div className={`h-full rounded-full transition-all ${reached ? "bg-amber-500" : "bg-[var(--accent)]"}`} style={{ width: `${percentage}%` }} />
    </div>
    {caption ? <p className="mt-2 text-[10px] leading-4 text-[var(--muted)]">{caption}</p> : null}
  </div>;
}

export function UsageMeters({ usage }: { usage: MemberUsage }) {
  const meters = [
    { key: "contacts" as const, label: "Contacts", value: usage.contacts, limit: FREE_PLAN_LIMITS.contacts },
    { key: "groups" as const, label: "Groups", value: usage.groups, limit: FREE_PLAN_LIMITS.groups },
    { key: "companies" as const, label: "Companies", value: usage.companies, limit: FREE_PLAN_LIMITS.companies },
    { key: "activeSharingRelationships" as const, label: "Active sharing", value: usage.activeSharingRelationships, limit: FREE_PLAN_LIMITS.activeSharingRelationships },
    { key: "pendingInvitations" as const, label: "Pending invitations", value: usage.pendingInvitations, limit: FREE_PLAN_LIMITS.pendingInvitations },
    { key: "csvImportsPerMonth" as const, label: "CSV imports this month", value: usage.csvImportsPerMonth, limit: FREE_PLAN_LIMITS.csvImportsPerMonth },
    { key: "vcardImportsPerMonth" as const, label: "vCard imports this month", value: usage.vcardImportsPerMonth, limit: FREE_PLAN_LIMITS.vcardImportsPerMonth },
    { key: "profilePictures" as const, label: "Profile photo", value: usage.profilePictures, limit: FREE_PLAN_LIMITS.profilePictures, caption: "One private profile photo; replacing it is always allowed.", replaceable: true },
  ];
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {meters.map((meter) => <UsageMeter key={meter.key} label={meter.label} value={meter.value} limit={meter.limit} caption={"caption" in meter ? meter.caption : undefined} replaceable={"replaceable" in meter ? meter.replaceable : undefined} />)}
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <p className="text-xs font-semibold">Images</p>
      <p className="mt-1 text-[11px] text-[var(--muted)]">JPEG, PNG, or WebP up to {FREE_PLAN_LIMITS.imageUploadBytes / (1024 * 1024)} MB each.</p>
      <p className="mt-2 text-[10px] leading-4 text-[var(--muted)]">Contact pictures are available without a separate count quota.</p>
    </div>
  </div>;
}

export function MemberUsageCard({ usage, plan = "free", compact = false }: { usage: MemberUsage; plan?: SubscriptionPlanId; compact?: boolean }) {
  const primary = [
    { key: "contacts" as const, label: "Contacts", value: usage.contacts, limit: FREE_PLAN_LIMITS.contacts },
    { key: "groups" as const, label: "Groups", value: usage.groups, limit: FREE_PLAN_LIMITS.groups },
    { key: "companies" as const, label: "Companies", value: usage.companies, limit: FREE_PLAN_LIMITS.companies },
    { key: "activeSharingRelationships" as const, label: "Active sharing", value: usage.activeSharingRelationships, limit: FREE_PLAN_LIMITS.activeSharingRelationships },
  ];
  return <Card className={compact ? "p-4" : "p-5"}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><ShieldCheck size={17} /></span>
        <div><p className="text-xs font-semibold">Your plan & usage</p><p className="mt-1 text-[10px] text-[var(--muted)]">{PLAN_CATALOG[plan].name} plan · monthly imports reset on the first in UTC.</p></div>
      </div>
      <Link href="/plans" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline">View plans <ArrowUpRight size={13} /></Link>
    </div>
    <div className={`mt-4 grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
      {primary.map((item) => {
        const percentage = Math.min(100, Math.round((item.value / item.limit) * 100));
        return <div key={item.key} className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-medium text-[var(--muted)]">{item.label}</span><span className="text-[10px] font-semibold">{formatNumber.format(item.value)}/{item.limit}</span></div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className={`h-full rounded-full ${item.value >= item.limit ? "bg-amber-500" : "bg-[var(--accent)]"}`} style={{ width: `${percentage}%` }} /></div>
        </div>;
      })}
    </div>
    {!compact ? <p className="mt-3 text-[10px] text-[var(--muted)]">CSV {usage.csvImportsPerMonth}/{FREE_PLAN_LIMITS.csvImportsPerMonth} · vCard {usage.vcardImportsPerMonth}/{FREE_PLAN_LIMITS.vcardImportsPerMonth} this month</p> : null}
  </Card>;
}

export function ResourceLimitNotice({ resource, current, limit }: { resource: Extract<QuotaResource, "contacts" | "groups" | "companies">; current: number; limit: number }) {
  const label = QUOTA_LABELS[resource];
  const resourceName = label.charAt(0).toUpperCase() + label.slice(1);
  return <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-amber-950 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-100">
    <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold">You’ve reached your Free {resourceName.toLowerCase()} limit</p>
      <p className="mt-1 text-[11px] leading-5 text-amber-900/80 dark:text-amber-200/80">You’re using {current} of {limit}. Your existing records remain available to view, edit, export, and delete. See what’s included in each plan.</p>
    </div>
    <Link href="/plans" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-[10px] font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100 dark:hover:bg-amber-950/60">View plans <ArrowUpRight size={12} /></Link>
  </div>;
}
