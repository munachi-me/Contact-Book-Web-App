import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Clock3, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { PlanComparisonTable, PricingCards } from "@/components/subscriptions/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPublicPlanDefinitions } from "@/lib/subscriptions/plan-service";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Contact Book 2.0 pricing: a free plan available today, with Plus and Pro coming soon. No payment provider is connected yet.",
};

function buildFaqs(imageMb: number) {
  return [
  {
    q: "Is the Free plan really free?",
    a: "Yes. Every new account is assigned to Free automatically with the contact, group, company, sharing, import, export, photo, and birthday features shown above. There is no trial period and no card requirement.",
  },
  {
    q: "Can I buy Plus or Pro today?",
    a: "No. Plus and Pro are shown as coming soon. There is no checkout, no payment provider, and no way to activate a paid plan from the app or the browser. The limits shown for those tiers are indicative and may change.",
  },
  {
    q: "What happens when I reach a Free limit?",
    a: "Creation of the affected resource is paused, but your existing data stays available. You can still open, edit, export, and delete contacts, groups, companies, shares, and invitations. Limits never lock you out of your own records.",
  },
  {
    q: "How are monthly imports counted?",
    a: "One successful CSV import and one successful vCard import count per batch, only when at least one contact is committed. Previews, failed requests, and duplicate-only batches do not count. Counters reset at 00:00 UTC on the first day of each month.",
  },
  {
    q: "What image sizes are supported?",
    a: `JPEG, PNG, and WebP up to ${imageMb} MB per image on the current Free plan. Files are validated by their decoded content, re-encoded, and stored under random object keys in private S3-compatible storage. PostgreSQL stores only keys and metadata.`,
  },
  ];
}

export const revalidate = 60;

export default async function PricingPage() {
  const plans = await getPublicPlanDefinitions();
  const freePlan = plans.find((plan) => plan.id === "free") ?? plans[0];
  const faqs = buildFaqs(freePlan ? Math.round(freePlan.limits.imageUploadBytes / 1024 ** 2) : 2);
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden border-b border-line">
          <div className="pointer-events-none absolute inset-0 -z-10 surface-grid mask-fade-b opacity-30" />
          <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 lg:py-20">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[10.5px] font-medium text-ink-muted shadow-xs">
              <Sparkles size={11} className="text-brand-ink" /> Free available now · Paid tiers coming soon
            </span>
            <h1 className="type-display mx-auto mt-4 max-w-3xl text-balance text-ink">Simple pricing. <span className="font-serif font-normal italic text-brand-ink">Honest</span> limits.</h1>
            <p className="mx-auto mt-4 max-w-xl text-[14px] leading-6 text-ink-muted">
              Start with a plan that is genuinely useful. Paid tiers are still in design, so their quotas are clearly marked as
              indicative and cannot be purchased or activated.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 text-[11px] text-ink-muted">
              <span className="flex items-center gap-1.5"><Check size={12} className="text-brand-ink" /> No card required</span>
              <span className="flex items-center gap-1.5"><Check size={12} className="text-brand-ink" /> Cancel-free by design</span>
              <span className="flex items-center gap-1.5"><ShieldCheck size={12} className="text-brand-ink" /> Server-enforced quotas</span>
            </div>
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
            <PricingCards plans={plans} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/20 bg-warning-soft px-3.5 py-2.5 text-[11px] text-warning">
              <span className="flex items-center gap-1.5"><Clock3 size={13} /> Plus and Pro are not available to purchase. No payment provider is connected.</span>
              <Link href="/register" className="font-semibold underline-offset-4 hover:underline">Start on Free <ArrowRight size={11} className="inline" /></Link>
            </div>
          </div>
        </section>

        <section className="border-b border-line bg-surface/50">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
            <div className="mb-5 max-w-2xl">
              <p className="eyebrow">Compare</p>
              <h2 className="type-h2 mt-1.5 text-ink">Everything, side by side.</h2>
              <p className="mt-2 text-[12.5px] leading-5 text-ink-muted">Paid-tier numbers are planned and indicative only. Free limits are enforced today.</p>
            </div>
            <PlanComparisonTable plans={plans} />
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-b border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.7fr_1.3fr] lg:py-16">
            <div>
              <p className="eyebrow">FAQ</p>
              <h2 className="type-h2 mt-1.5 text-ink">Questions, answered <span className="font-serif font-normal italic">plainly</span>.</h2>
              <p className="mt-2 text-[12.5px] leading-5 text-ink-muted">Still deciding? The Free plan is the whole product, not a teaser.</p>
              <Button asChild variant="secondary" size="sm" className="mt-4"><Link href="/register">Create a free account</Link></Button>
            </div>
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {faqs.map((faq) => (
                <details key={faq.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-[12.5px] font-medium text-ink transition hover:bg-surface-2/60 [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <span className="text-ink-muted transition group-open:rotate-45"><span className="text-[16px] leading-none">+</span></span>
                  </summary>
                  <p className="px-4 pb-4 text-[12px] leading-6 text-ink-muted">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6">
            <Badge variant="brand" className="mx-auto">Free forever</Badge>
            <h2 className="type-h2 mx-auto mt-3 max-w-lg text-balance text-ink">Your people, in one calm place.</h2>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button asChild><Link href="/register">Start free <ArrowRight size={14} /></Link></Button>
              <Button asChild variant="secondary"><Link href="/login">Sign in</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
