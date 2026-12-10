import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Clock3, ContactRound, Sparkles } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UsageMeters } from "@/components/subscriptions/usage-components";
import { FREE_PLAN_LIMITS, PLAN_CATALOG } from "@/lib/subscriptions/plans";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export const metadata: Metadata = { title: "Plans & usage" };

const planCards = [PLAN_CATALOG.free, PLAN_CATALOG.plus, PLAN_CATALOG.pro];

export default async function PlansPage() {
  const member = await requireMember();
  const usage = await getMemberUsage(member.id);
  const resetDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(usage.resetsAt));

  return <PageContainer>
    <PageHeader eyebrow="Plans & usage" title="A plan that grows with your network" icon={Sparkles} description="Start with a generous Free workspace. Plus and Pro are planned, but not available to purchase or activate yet." actions={<Badge variant="blue">{PLAN_CATALOG[member.subscriptionPlan].name} plan</Badge>} />

    <section className="relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-[linear-gradient(135deg,var(--surface)_0%,var(--accent-soft)_100%)] p-6 shadow-[var(--shadow)] sm:p-9" aria-labelledby="plans-heading">
      <div className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full bg-[var(--accent)] opacity-[.07] blur-3xl" />
      <div className="relative max-w-2xl">
        <Badge variant="neutral"><ContactRound size={13} className="mr-1.5" />No payment setup required</Badge>
        <h2 id="plans-heading" className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Useful from day one. Clear about what’s next.</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--muted)]">Keep your contacts, companies, groups, notes, photos, exports, search, filters, and birthday reminders in one place. Your existing data stays yours even when you reach a Free plan limit.</p>
      </div>
    </section>

    <div className="mt-6 grid gap-4 lg:grid-cols-3">
      {planCards.map((plan) => {
        const current = member.subscriptionPlan === plan.id;
        const available = plan.availability === "available";
        return <Card key={plan.id} className={`relative flex h-full flex-col overflow-hidden p-5 sm:p-6 ${plan.id === "free" ? "border-[color-mix(in_srgb,var(--accent)_45%,var(--border))] shadow-[0_16px_38px_color-mix(in_srgb,var(--accent)_10%,transparent)]" : ""}`}>
          {plan.id === "free" ? <div className="absolute inset-x-0 top-0 h-1 bg-[var(--accent)]" /> : null}
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-lg font-bold">{plan.name}</p><p className="mt-1 text-xs leading-5 text-[var(--muted)]">{plan.description}</p></div>
            {current ? <Badge variant="green">Current plan</Badge> : available ? <Badge variant="neutral">Available</Badge> : <Badge variant="amber"><Clock3 size={12} className="mr-1" />Coming soon</Badge>}
          </div>
          <div className="mt-6 min-h-12 border-b border-[var(--border)] pb-4">
            {available ? <p className="text-2xl font-bold tracking-tight">Free<span className="ml-1 text-xs font-medium text-[var(--muted)]">forever</span></p> : <p className="text-lg font-semibold">Coming soon</p>}
            {!available ? <p className="mt-1 text-[10px] text-[var(--muted)]">Pricing and exact quotas have not been set.</p> : null}
          </div>
          <ul className="mt-4 flex-1 space-y-3">
            {plan.highlights.map((highlight) => <li key={highlight} className="flex items-start gap-2.5 text-[11px] leading-5"><Check size={14} className="mt-0.5 shrink-0 text-[var(--success)]" /><span>{highlight}</span></li>)}
          </ul>
          {available ? <Button asChild variant={current ? "secondary" : "default"} className="mt-6 w-full"><Link href="#usage">{current ? "View your usage" : "Review Free details"}<ArrowRight size={15} /></Link></Button> : <Button type="button" variant="secondary" disabled className="mt-6 w-full">Coming soon</Button>}
        </Card>;
      })}
    </div>

    <section id="usage" className="mt-8 scroll-mt-24" aria-labelledby="usage-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[var(--accent)]">Your account</p><h2 id="usage-heading" className="mt-1 text-lg font-bold">Free plan usage</h2><p className="mt-1 text-xs text-[var(--muted)]">Monthly import counters reset on {resetDate} at 00:00 UTC.</p></div>
        <Link href="/dashboard" className="text-xs font-semibold text-[var(--accent)] hover:underline">Back to your workspace</Link>
      </div>
      <UsageMeters usage={usage} />
      <Card className="mt-4 p-4 sm:p-5">
        <div className="flex items-start gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"><Sparkles size={15} /></span><div className="min-w-0 flex-1"><h3 className="text-xs font-semibold">Included on Free</h3><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{PLAN_CATALOG.free.includedFeatures.map((feature) => <div key={feature} className="flex items-center gap-2 text-[11px] text-[var(--muted)]"><Check size={13} className="shrink-0 text-[var(--success)]" />{feature}</div>)}</div><p className="mt-3 text-[11px] leading-5 text-[var(--muted)]">If a creation limit is reached, you can still view, edit, export, and delete existing data. Paid plans are Coming Soon; no checkout or plan activation is available.</p></div></div>
      </Card>
      <p className="mt-3 text-[10px] text-[var(--muted)]">Per-image upload maximum: {FREE_PLAN_LIMITS.imageUploadBytes / (1024 * 1024)} MB. Your profile photo can be replaced at any time.</p>
    </section>
  </PageContainer>;
}
