import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Cake, ContactRound, FileInput, Share2, UserPlus } from "lucide-react";
import { AppPreview, DirectoryPreview, GroupsPreview, SharingPreview } from "@/components/marketing/app-preview";
import { CtaBand, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "How it works",
  description: "Create a free Contact Book account, add or import contacts, organize groups and companies, track birthdays, and share only what you choose.",
};

const steps = [
  { number: "01", icon: UserPlus, title: "Create your free account", text: "Choose an email and password. Your Free plan is active immediately — no verification email, no card, and no sales call.", detail: "100 contacts · 5 groups · 10 companies" },
  { number: "02", icon: ContactRound, title: "Add or import your people", text: "Start with one contact or bring a CSV or vCard file. Review the import before anything is committed to your workspace.", detail: "Manual entry, CSV and vCard" },
  { number: "03", icon: FileInput, title: "Organize with context", text: "Create groups for the circles in your life, connect people to companies, and mark favorites for quick access.", detail: "Groups, companies and labels" },
  { number: "04", icon: Cake, title: "Keep the dates that matter", text: "Add birthdays and open the birthday view to see what is coming up in your timezone, including today.", detail: "Dashboard and calendar views" },
  { number: "05", icon: Share2, title: "Share intentionally", text: "Invite another registered member to a contact or group. Choose viewer or editor access and revoke it whenever you need to.", detail: "Explicit, revocable permissions" },
];

export default function HowItWorksPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="How it works"
        title={<>From a blank book to a <span className="font-serif font-normal italic text-brand-ink">useful</span> directory.</>}
        description="Five direct steps. No onboarding maze, no mandatory integrations, and no features hidden behind a plan you cannot buy yet."
        actions={<><Button asChild size="lg"><Link href="/register">Create free account <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/product-tour">Tour the workspace</Link></Button></>}
        aside={<DirectoryPreview />}
      />

      <Section>
        <SectionHeading eyebrow="The workflow" title="Start small. Stay organized." description="Each step maps to an actual screen in Contact Book. You can stop at any point and come back later." />
        <div className="mt-9 grid gap-3 lg:grid-cols-5">
          {steps.map(({ number, icon: Icon, title, text, detail }) => (
            <article key={number} className="relative rounded-xl border border-line bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-medium text-faint">{number}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Icon size={14} /></span>
              </div>
              <h2 className="mt-4 text-[13px] font-semibold leading-snug text-ink">{title}</h2>
              <p className="mt-1.5 text-[11.5px] leading-5 text-ink-muted">{text}</p>
              <p className="mt-3 border-t border-line pt-2.5 text-[10px] font-medium text-brand-ink">{detail}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="min-w-0"><AppPreview /></div>
          <div>
            <SectionHeading eyebrow="Your home screen" title="A dashboard that tells you what to do next." description="Recent contacts, favorites, birthdays, activity and plan usage are visible without opening five different pages." />
            <p className="mt-4 text-[12.5px] leading-6 text-ink-muted">When a Free limit is close, you see a quiet warning before it is reached. When a limit is reached, existing records remain available to open, edit, export and delete.</p>
          </div>
        </div>
      </Section>

      <Section>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 min-w-0 lg:order-1"><GroupsPreview /></div>
          <div className="order-1 lg:order-2">
            <SectionHeading eyebrow="Organization" title="One person, several contexts." description="A contact can be part of a group, work at a company, and be shared with another member. Those relationships stay separate from the contact record." />
            <div className="mt-5 grid gap-2 text-[12px] text-ink-soft">
              <p className="rounded-lg border border-line bg-surface px-3 py-2.5">Groups are collections you control. Deleting a group does not delete its contacts.</p>
              <p className="rounded-lg border border-line bg-surface px-3 py-2.5">Companies hold organization details and show associated people.</p>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Sharing" title="Access is a decision, not a default." description="Nothing is shared automatically. An invitation must be accepted before a contact or group appears in another member's workspace." />
            <p className="mt-4 text-[12.5px] leading-6 text-ink-muted">Viewers can read. Editors can update. Private notes remain private. Access can be revoked at any time from the sharing page.</p>
          </div>
          <div className="min-w-0"><SharingPreview /></div>
        </div>
      </Section>

      <CtaBand title="Your people, thoughtfully organized." description="Open a free workspace and add the first contact in the next minute." />
    </MarketingPage>
  );
}
