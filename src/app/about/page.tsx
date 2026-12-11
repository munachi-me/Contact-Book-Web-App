import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Database, HeartHandshake, LockKeyhole, Sparkles } from "lucide-react";
import { AppPreview } from "@/components/marketing/app-preview";
import { CheckList, CtaBand, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About",
  description: "Why Contact Book 2.0 exists, how it approaches contact organization, and its commitment to privacy and simplicity.",
};

export default function AboutPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="About"
        title={<>A quieter place for your <span className="font-serif font-normal italic text-brand-ink">people</span>.</>}
        description="Contact Book is a focused contact manager for personal and professional relationships. It exists because the details that make a relationship useful are often scattered across phones, spreadsheets and memory."
        actions={<><Button asChild size="lg"><Link href="/register">Start free <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/features">What is included</Link></Button></>}
        aside={<AppPreview />}
      />

      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Why it exists" title="Organization should reduce effort, not add it." />
          <div className="space-y-4 text-[13px] leading-7 text-ink-muted">
            <p>Most contact tools either behave like a corporate CRM or a basic phone book. One asks for too much structure. The other forgets the context that makes a person more than a row.</p>
            <p>Contact Book takes the middle path: a directory that is quick to scan, a profile that keeps useful details together, and sharing that is explicit rather than assumed. The interface should feel calm even when the directory is large.</p>
            <p>The product is built in public as Contact Book 2.0. The current release is the Free plan; Plus and Pro are clearly marked as coming soon while their terms are still being defined.</p>
          </div>
        </div>
      </Section>

      <Section tone="surface">
        <SectionHeading eyebrow="The approach" title="Four principles." description="These decisions shape the product more than any individual screen." />
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            { icon: Sparkles, title: "Useful before decorative", text: "Every panel should help you find, understand or act on a person. We remove interface that only exists to fill space." },
            { icon: Database, title: "One source of truth", text: "A contact belongs to you. Groups, companies and shares are relationships around that record, not copies of it." },
            { icon: LockKeyhole, title: "Private unless shared", text: "Private notes are private. Sharing requires an invitation, a permission choice and, where required, acceptance." },
            { icon: HeartHandshake, title: "No lock-in", text: "You can export your contacts, edit your data and delete records. Reaching a plan limit never locks you out of what you already own." },
          ].map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-line bg-surface p-5 shadow-xs">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Icon size={15} /></span>
              <h2 className="mt-4 text-[14px] font-semibold text-ink">{title}</h2>
              <p className="mt-1.5 text-[12px] leading-6 text-ink-muted">{text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Privacy" title="Only claims we can support." description="Contact Book does not claim security certifications, audits or encryption guarantees that have not been established. The security page describes the controls that are implemented today." />
            <div className="mt-5"><CheckList items={["Member-scoped data access", "Private notes separated from shared notes", "Server-side ownership checks", "Random image object keys", "Audited administrator access", "CSV and vCard export"]} /></div>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-[14px] font-semibold text-ink">What this page does not contain</h2>
            <p className="mt-2 text-[12px] leading-6 text-ink-muted">No invented company history, team biographies, customer counts, funding claims or testimonials. Contact Book is a software project, and this page describes the product rather than a fictional company story.</p>
            <div className="mt-4 flex flex-wrap gap-2 text-[10.5px] text-ink-muted"><span className="rounded-md border border-line px-2 py-1">No tracking pixels</span><span className="rounded-md border border-line px-2 py-1">No email verification service</span><span className="rounded-md border border-line px-2 py-1">No payment provider</span></div>
          </div>
        </div>
      </Section>

      <CtaBand title="Your people, thoughtfully organized." description="A free workspace, a clear directory and room to grow when the product is ready." />
    </MarketingPage>
  );
}
