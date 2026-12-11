import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, ContactRound, Info, LockKeyhole } from "lucide-react";
import {
  AppPreview,
  BirthdaysPreview,
  ContactPreview,
  DirectoryPreview,
  GroupsPreview,
  PlanUsagePreview,
  SharingPreview,
} from "@/components/marketing/app-preview";
import { CtaBand, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Product tour",
  description: "A read-only tour of Contact Book 2.0 using clearly labelled example data: dashboard, contacts, profile, groups, birthdays, sharing and plan usage.",
};

const stops = [
  { id: "dashboard", label: "Dashboard" },
  { id: "contacts", label: "Contacts" },
  { id: "profile", label: "Profile" },
  { id: "groups", label: "Groups" },
  { id: "birthdays", label: "Birthdays" },
  { id: "sharing", label: "Sharing" },
  { id: "usage", label: "Plan usage" },
];

export default function ProductTourPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Product tour"
        title={<>See the whole workspace, <span className="font-serif font-normal italic text-brand-ink">calmly</span>.</>}
        description="These previews use a small, clearly labelled set of example records to show the real interface. Nothing on this page reads from a member workspace or writes to the database."
        actions={<><Button asChild size="lg"><Link href="/register">Start your own <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/features">Read the features</Link></Button></>}
        aside={<AppPreview />}
      />

      <div className="sticky top-14 z-20 border-b border-line bg-[var(--header-bg)] backdrop-blur-xl">
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 sm:px-6" aria-label="Tour sections">
          {stops.map((stop) => <a key={stop.id} href={`#${stop.id}`} className="shrink-0 rounded-md px-2.5 py-1.5 text-[11.5px] font-medium text-ink-muted hover:bg-surface-2 hover:text-ink">{stop.label}</a>)}
        </nav>
      </div>

      <div className="border-b border-line bg-warning-soft/60">
        <div className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-3 text-[11.5px] leading-5 text-warning sm:px-6">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p><strong className="font-semibold">Demo data only.</strong> Names, companies, dates and usage numbers on this page are examples. This tour is read-only and does not expose private member records.</p>
        </div>
      </div>

      <Section id="dashboard">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[10px] text-faint">01 / Dashboard</p>
            <SectionHeading eyebrow="Overview" title="The first screen is a starting point." description="A greeting, compact counts, recent people, birthdays, favorites and usage. No oversized vanity metrics." />
          </div>
          <div className="min-w-0"><AppPreview /></div>
        </div>
      </Section>

      <Section id="contacts" tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="order-2 min-w-0 lg:order-1"><DirectoryPreview /></div>
          <div className="order-1 lg:order-2">
            <p className="font-mono text-[10px] text-faint">02 / Contacts</p>
            <SectionHeading eyebrow="Directory" title="Scan, search and act." description="The default view is a dense table with a clear name hierarchy, contact details, tags and a contextual menu." />
            <div className="mt-4 flex flex-wrap gap-2 text-[10.5px] text-ink-muted"><span className="rounded-md border border-line bg-surface px-2 py-1">Search</span><span className="rounded-md border border-line bg-surface px-2 py-1">Favorites</span><span className="rounded-md border border-line bg-surface px-2 py-1">Group / company</span><span className="rounded-md border border-line bg-surface px-2 py-1">Bulk selection</span></div>
          </div>
        </div>
      </Section>

      <Section id="profile">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[10px] text-faint">03 / Contact profile</p>
            <SectionHeading eyebrow="A person, in context" title="Details with room to breathe." description="Photo, phones, emails, company, job title, addresses, birthday, groups and notes. The important actions stay close to the name." />
            <div className="mt-4 flex items-center gap-2 text-[11px] text-ink-muted"><LockKeyhole size={13} className="text-brand-ink" /> Private notes stay private.</div>
          </div>
          <div className="min-w-0"><ContactPreview /></div>
        </div>
      </Section>

      <Section id="groups" tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 min-w-0 lg:order-1"><GroupsPreview /></div>
          <div className="order-1 lg:order-2">
            <p className="font-mono text-[10px] text-faint">04 / Groups</p>
            <SectionHeading eyebrow="Organization" title="Collections, not duplicates." description="Groups keep people together without copying them. A group can be shared as a unit with viewer or editor access." />
          </div>
        </div>
      </Section>

      <Section id="birthdays">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[10px] text-faint">05 / Birthdays</p>
            <SectionHeading eyebrow="Dates" title="Remember without a second calendar." description="Birthday data lives on the contact and appears in a calendar and list. Dates are displayed in your saved timezone." />
          </div>
          <div className="min-w-0"><BirthdaysPreview /></div>
        </div>
      </Section>

      <Section id="sharing" tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 min-w-0 lg:order-1"><SharingPreview /></div>
          <div className="order-1 lg:order-2">
            <p className="font-mono text-[10px] text-faint">06 / Sharing</p>
            <SectionHeading eyebrow="Relationships" title="A clear record of access." description="See what you have shared, with whom and at what permission level. Revoke access in one action." />
          </div>
        </div>
      </Section>

      <Section id="usage">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[10px] text-faint">07 / Plan usage</p>
            <SectionHeading eyebrow="Account" title="Limits without surprises." description="Every resource shows used and available capacity. The Free plan is the real product, not a short trial." />
            <div className="mt-4 space-y-2 text-[11.5px] text-ink-muted">
              <p className="flex items-center gap-2"><ContactRound size={12} /> Existing data stays accessible at a limit.</p>
              <p className="flex items-center gap-2"><Camera size={12} /> Images are capped at 2 MB per upload.</p>
            </div>
          </div>
          <div className="min-w-0"><PlanUsagePreview /></div>
        </div>
      </Section>

      <CtaBand title="Make it your own workspace." description="The tour is read-only. Create a free account to add real contacts, groups and notes." />
    </MarketingPage>
  );
}
