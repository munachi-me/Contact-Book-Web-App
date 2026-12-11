import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function MarketingPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  actions,
  aside,
  className,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("relative overflow-hidden border-b border-line", className)}>
      <div className="pointer-events-none absolute inset-0 -z-10 surface-grid mask-fade-b opacity-35" />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:py-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> {eyebrow}
          </span>
          <h1 className="mt-5 text-balance text-[36px] font-semibold leading-[1.02] tracking-[-0.045em] text-ink sm:text-[52px]">{title}</h1>
          <div className="mt-4 max-w-xl text-balance text-[14px] leading-7 text-ink-muted">{description}</div>
          {actions ? <div className="mt-7 flex flex-wrap items-center gap-2.5">{actions}</div> : null}
        </div>
        {aside ? <div className="min-w-0">{aside}</div> : null}
      </div>
    </section>
  );
}

export function Section({
  children,
  className,
  id,
  tone = "canvas",
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  tone?: "canvas" | "surface";
}) {
  return (
    <section id={id} className={cn("border-b border-line", tone === "surface" && "bg-surface/55", className)}>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">{children}</div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, align = "left", className }: { eyebrow?: string; title: React.ReactNode; description?: React.ReactNode; align?: "left" | "center"; className?: string }) {
  return (
    <div className={cn(align === "center" && "mx-auto max-w-2xl text-center", className)}>
      {eyebrow ? <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand-ink">{eyebrow}</p> : null}
      <h2 className="mt-2.5 text-balance text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[36px]">{title}</h2>
      {description ? <p className={cn("mt-3 text-[13.5px] leading-7 text-ink-muted", align === "center" && "mx-auto")}>{description}</p> : null}
    </div>
  );
}

export function CtaBand({ title = "Give your people a better home.", description = "Set up a private workspace in under a minute. No verification email, no card details, no catch." }: { title?: string; description?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
      <div className="relative overflow-hidden rounded-2xl border border-inverse-line bg-inverse-canvas px-6 py-10 text-white sm:px-10">
        <div className="pointer-events-none absolute inset-0 dot-grid opacity-[0.12]" />
        <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">Start free</p>
            <h2 className="mt-2.5 text-balance text-[27px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[34px]">{title}</h2>
            <p className="mt-2 text-[12.5px] leading-6 text-white/55">{description}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild size="lg"><Link href="/register">Create free account <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/pricing">Compare plans</Link></Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqList({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-[12.5px] font-medium text-ink transition hover:bg-surface-2/60 [&::-webkit-details-marker]:hidden">
            {item.q}
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted transition group-open:rotate-180" />
          </summary>
          <div className="px-4 pb-4 text-[12px] leading-6 text-ink-muted">{item.a}</div>
        </details>
      ))}
    </div>
  );
}

export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-[12px] leading-5 text-ink-soft">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-ink" /> {item}
        </li>
      ))}
    </ul>
  );
}
