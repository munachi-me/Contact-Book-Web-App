import Link from "next/link";
import {
  ArrowRight,
  Cake,
  Check,
  ContactRound,
  FileInput,
  LockKeyhole,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  UsersRound,
  BriefcaseBusiness,
} from "lucide-react";
import { AppPreview, ContactPreview, DirectoryPreview, SharingPreview } from "@/components/marketing/app-preview";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { PricingCards } from "@/components/subscriptions/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FaqList } from "@/components/marketing/page";
import { getPublicPlanDefinitions } from "@/lib/subscriptions/plan-service";

const features = [
  {
    icon: ContactRound,
    title: "A directory that stays readable",
    text: "Search, filter, favorite, and switch between a compact list and a visual grid. Every detail has a clear place.",
  },
  {
    icon: UsersRound,
    title: "Groups and companies",
    text: "Bring people together in groups and keep company context attached to the contacts who work there.",
  },
  {
    icon: Cake,
    title: "Birthdays you remember",
    text: "Timezone-aware reminders surface the moments that matter, without a separate calendar.",
  },
  {
    icon: Share2,
    title: "Sharing with intention",
    text: "Invite registered members to a contact or group with viewer or editor access. Revoke it whenever you choose.",
  },
  {
    icon: FileInput,
    title: "Your data moves with you",
    text: "Import CSV and vCard files with a review step, and export the current view at any time. No lock-in.",
  },
  {
    icon: ShieldCheck,
    title: "Private by default",
    text: "Private notes stay private. Server-side ownership checks and plan quotas protect every request.",
  },
];

const metrics = [
  { value: "Free", label: "plan available today" },
  { value: "100", label: "contacts to start" },
  { value: "2 MB", label: "safe image limit" },
  { value: "0", label: "verification emails" },
];

const securityPoints = [
  "Private and shared notes are separated at the data layer.",
  "Image uploads are validated by content, re-encoded, and stored under random keys.",
  "Every contact, group, company, and share is scoped to its owner on the server.",
  "Plan limits are enforced in database transactions, not in the browser.",
];

export const revalidate = 60;

export default async function HomePage() {
  const plans = await getPublicPlanDefinitions();
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden border-b border-line">
          <div className="pointer-events-none absolute inset-0 -z-10 surface-grid mask-fade-b opacity-40" />
          <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--brand)_10%,transparent),transparent_68%)] blur-2xl" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:py-24">
            <div className="max-w-xl">
              <Link href="/pricing" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-soft shadow-xs transition hover:border-line-strong">
                <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[9.5px] font-semibold text-brand-ink">FREE</span>
                Contact Book 2.0 is here
                <ArrowRight size={11} className="text-ink-muted" />
              </Link>
              <h1 className="type-display mt-5 text-balance text-ink">
                Your people,
                <br />
                <span className="font-serif font-normal italic text-brand-ink">thoughtfully</span> organized.
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-7 text-ink-muted">
                Contact Book is a private home for the people in your life. Keep the details that matter, remember the moments,
                and share only what you choose — in a workspace that feels calm from day one.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Button asChild size="lg">
                  <Link href="/register">Get started free <ArrowRight size={15} /></Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
              <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-ink-muted">
                {["Free forever plan", "Email & password only", "No card required"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5"><Check size={12} className="text-brand-ink" /> {item}</li>
                ))}
              </ul>
            </div>
            <div className="relative mx-auto w-full max-w-[560px]">
              <AppPreview />
              <div className="absolute -bottom-5 -left-3 hidden items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5 shadow-md sm:flex">
                <span className="flex size-7 items-center justify-center rounded-md bg-brand-soft text-brand-ink"><ShieldCheck size={14} /></span>
                <div>
                  <p className="text-[10.5px] font-semibold text-ink">Private by default</p>
                  <p className="text-[9.5px] text-ink-muted">Ownership checked on every request</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-line bg-surface/60">
            <div className="mx-auto grid max-w-6xl grid-cols-2 divide-line px-4 sm:grid-cols-4 sm:divide-x sm:px-6">
              {metrics.map((metric) => (
                <div key={metric.label} className="py-5 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                  <p className="text-[22px] font-semibold tracking-[-0.03em] text-ink">{metric.value}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="product" className="scroll-mt-20 border-b border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:py-24">
            <div className="max-w-lg">
              <p className="eyebrow">The workspace</p>
              <h2 className="type-h1 mt-2 text-ink">Less hunting. More knowing.</h2>
              <p className="mt-3 text-[14px] leading-6 text-ink-muted">
                The important parts of a relationship rarely live in one field. Contact Book keeps numbers, emails, companies,
                addresses, birthdays, and notes together — without turning your address book into a spreadsheet.
              </p>
              <div className="mt-7 space-y-4">
                {[
                  { icon: Search, title: "Find anyone in a keystroke", text: "Search names, phones, and emails across your directory." },
                  { icon: Sparkles, title: "Know what needs attention", text: "Favorites, recent updates, upcoming birthdays, and plan usage on one dashboard." },
                  { icon: Share2, title: "Share a person, not your whole book", text: "Scoped access for contacts and groups, with clear permissions." },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="flex gap-3">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted"><Icon size={15} /></span>
                    <div>
                      <h3 className="text-[12.5px] font-semibold text-ink">{title}</h3>
                      <p className="mt-0.5 text-[11.5px] leading-5 text-ink-muted">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Button asChild variant="secondary" size="sm" className="mt-7">
                <Link href="/product-tour">Explore the workspace <ArrowRight size={13} /></Link>
              </Button>
            </div>
            <DirectoryPreview />
          </div>
        </section>

        <section id="features" className="scroll-mt-20 border-b border-line bg-surface/50">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="max-w-2xl">
              <p className="eyebrow">Built for real life</p>
              <h2 className="type-h1 mt-2 text-ink">The details that make people, <span className="font-serif font-normal italic">people</span>.</h2>
              <p className="mt-3 text-[14px] leading-6 text-ink-muted">
                Six focused capabilities instead of a hundred settings. Each one works the way you expect on the first try.
              </p>
            </div>
            <div className="mt-9 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title} className="group bg-surface p-5 transition-colors hover:bg-surface-2/50">
                  <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink"><Icon size={15} strokeWidth={1.9} /></span>
                  <h3 className="mt-3 text-[13px] font-semibold text-ink">{title}</h3>
                  <p className="mt-1 text-[11.5px] leading-5 text-ink-muted">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
            <div className="order-2 lg:order-1"><ContactPreview /></div>
            <div className="order-1 max-w-lg lg:order-2">
              <p className="eyebrow">Contact profiles</p>
              <h2 className="type-h1 mt-2 text-ink">A profile that remembers.</h2>
              <p className="mt-3 text-[14px] leading-6 text-ink-muted">
                Phone numbers and emails sit next to company, job title, websites, social links, addresses, groups, and notes.
                Add a photo, mark a favorite, and keep the context that makes the next conversation easier.
              </p>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {["Multiple phones and emails", "Company and job title", "Websites and social links", "Birthday and addresses", "Groups and labels", "Private and shared notes"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5 text-[11.5px] text-ink-soft"><Check size={12} className="text-brand-ink" /> {item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="border-b border-line bg-surface/50">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
            <div className="max-w-lg">
              <p className="eyebrow">Sharing</p>
              <h2 className="type-h1 mt-2 text-ink">Share with intention.</h2>
              <p className="mt-3 text-[14px] leading-6 text-ink-muted">
                Invite a registered member to a single contact or a whole group. Choose viewer or editor access, see every active
                relationship, and revoke access in one click. Your private notes never travel with a share.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Badge variant="brand">Viewer or editor</Badge>
                <Badge variant="neutral">Invitation inbox</Badge>
                <Badge variant="neutral">Revocable anytime</Badge>
              </div>
              <Button asChild variant="secondary" size="sm" className="mt-6">
                <Link href="/register">Try sharing free <ArrowRight size={13} /></Link>
              </Button>
            </div>
            <SharingPreview />
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="eyebrow">Pricing</p>
                <h2 className="type-h1 mt-2 text-ink">Start free. Grow when it makes sense.</h2>
                <p className="mt-3 text-[14px] leading-6 text-ink-muted">
                  Every account begins on Free with real, usable limits. Plus and Pro are in design and clearly marked as coming soon —
                  no checkout, no payment provider, no fake activation.
                </p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href="/pricing">Compare plans <ArrowRight size={13} /></Link>
              </Button>
            </div>
            <PricingCards className="mt-8" plans={plans} />
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:py-20">
            <div className="max-w-lg">
              <p className="eyebrow">How it works</p>
              <h2 className="type-h1 mt-2 text-ink">Three steps to a calmer directory.</h2>
              <p className="mt-3 text-[14px] leading-6 text-ink-muted">No onboarding maze. No mandatory integrations. Add people, organize them, and keep the details close.</p>
              <Button asChild variant="secondary" size="sm" className="mt-5"><Link href="/how-it-works">See the full workflow <ArrowRight size={13} /></Link></Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[{ number: "01", title: "Create an account", text: "Your Free workspace is active immediately." }, { number: "02", title: "Add or import", text: "Start with one person or bring a CSV or vCard file." }, { number: "03", title: "Organize and share", text: "Use groups, companies and explicit sharing." }].map((step) => (
                <article key={step.number} className="rounded-xl border border-line bg-surface p-4 shadow-xs">
                  <span className="font-mono text-[10px] text-faint">{step.number}</span>
                  <h3 className="mt-3 text-[13px] font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1 text-[11.5px] leading-5 text-ink-muted">{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="security" className="scroll-mt-20 border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="relative overflow-hidden rounded-2xl border border-inverse-line bg-inverse-canvas p-6 text-white sm:p-10">
              <div className="pointer-events-none absolute inset-0 opacity-[0.16] surface-grid" />
              <div className="relative grid gap-10 lg:grid-cols-[1fr_1fr]">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-inverse-line bg-inverse-surface px-2.5 py-1 text-[10.5px] font-medium text-white/70">
                    <LockKeyhole size={12} /> Privacy &amp; security
                  </span>
                  <h2 className="mt-4 text-[28px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[34px]">
                    Your people are not a growth metric.
                  </h2>
                  <p className="mt-3 max-w-md text-[13px] leading-6 text-white/60">
                    Contact Book is built around explicit ownership. Nothing is shared by default, nothing is sold, and the
                    application does not depend on an email delivery service or a tracking network.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2">
                    <Link href="/register" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[12.5px] font-medium text-brand-contrast transition hover:bg-brand-hover">
                      Create your free account <ArrowRight size={14} />
                    </Link>
                    <Link href="/pricing" className="inline-flex h-9 items-center rounded-md border border-inverse-line px-3.5 text-[12.5px] font-medium text-white/80 transition hover:bg-white/[0.06]">
                      Read about plans
                    </Link>
                  </div>
                </div>
                <ul className="space-y-3">
                  {securityPoints.map((point) => (
                    <li key={point} className="flex gap-2.5 rounded-lg border border-inverse-line bg-inverse-surface px-3.5 py-3 text-[11.5px] leading-5 text-white/70">
                      <Check size={13} className="mt-0.5 shrink-0 text-brand" /> {point}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.65fr_1.35fr] lg:py-20">
            <div>
              <p className="eyebrow">FAQ</p>
              <h2 className="type-h1 mt-2 text-ink">A few honest answers.</h2>
              <p className="mt-3 text-[12.5px] leading-6 text-ink-muted">More detail is available on the dedicated FAQ page.</p>
              <Button asChild variant="secondary" size="sm" className="mt-4"><Link href="/faq">Read the FAQ</Link></Button>
            </div>
            <FaqList items={[
              { q: "Is Contact Book really free?", a: "Yes. Every account starts on Free with 100 contacts, 5 groups, 10 companies, sharing, imports, exports, photos and birthday reminders. There is no trial period and no card requirement." },
              { q: "Do I need to verify my email?", a: "No. Registration creates an active Free workspace immediately. Contact Book does not require an email verification step or depend on an email delivery service." },
              { q: "What happens at a Free limit?", a: "New actions that would exceed the limit pause, but existing records stay available to open, edit, export and delete. Limits never lock you out of your own data." },
              { q: "Can I buy Plus or Pro?", a: "Not yet. Plus and Pro are clearly marked Coming Soon and their limits are indicative. No payment provider, checkout or client-side activation exists." },
            ]} />
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:py-20">
            <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-line bg-surface shadow-xs"><BriefcaseBusiness size={20} className="text-brand-ink" /></span>
            <h2 className="type-h1 mx-auto mt-5 max-w-xl text-balance text-ink">Give your people a better home.</h2>
            <p className="mx-auto mt-3 max-w-lg text-[13.5px] leading-6 text-ink-muted">
              Set up a private workspace in under a minute. No verification email, no payment details, no catch.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Button asChild size="lg"><Link href="/register">Get started free <ArrowRight size={15} /></Link></Button>
              <Button asChild variant="secondary" size="lg"><Link href="/login">Sign in</Link></Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
