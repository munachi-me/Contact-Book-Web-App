import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, CircleAlert, Database, Eye, FileDown, Image, LockKeyhole, ShieldCheck, UserCog } from "lucide-react";
import { CtaBand, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Security & privacy",
  description: "Implemented security controls in Contact Book 2.0: account isolation, private notes, sharing permissions, administrator auditing, image validation, export and deletion.",
};

const controls = [
  { icon: Database, title: "Account isolation", text: "Contact, group, company, note and share queries are scoped to the authenticated member on the server. Member IDs are not accepted from the browser as authority." },
  { icon: LockKeyhole, title: "Private notes", text: "Notes have an explicit visibility value. A shared contact exposes only notes marked shared; private notes remain owner-only. Administrator note access is audited." },
  { icon: Eye, title: "Sharing permissions", text: "Contact and group shares use viewer or editor permissions. Pending invitations do not grant access until accepted, and owners can revoke a share." },
  { icon: UserCog, title: "Administrator access", text: "Administrator authentication is separate from member authentication. Sensitive actions, including viewing member workspaces and private notes, are written to the audit log." },
  { icon: Image, title: "Image storage", text: "JPEG, PNG and WebP uploads are capped at 2 MB, validated by MIME type and decoded content, and stored under random object keys in private S3-compatible storage. PostgreSQL stores keys and metadata, not image binaries." },
  { icon: FileDown, title: "Export and deletion", text: "Members can export contacts as CSV or vCard. Contacts, groups, companies, notes and shares can be deleted. Obsolete images are removed when their owner or resource is permanently deleted." },
];

export default function SecurityPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Security & privacy"
        title={<>Your people are not a <span className="font-serif font-normal italic text-brand-ink">growth metric</span>.</>}
        description="Contact Book is built around explicit ownership. Nothing is shared by default, private notes stay private, and plan limits are enforced by the server rather than the browser."
        actions={<><Button asChild size="lg"><Link href="/privacy">Read the privacy policy <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/contact">Report a concern</Link></Button></>}
        aside={
          <div className="rounded-xl border border-line bg-surface p-5 shadow-md">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-ink"><ShieldCheck size={14} /> Implemented today</div>
            <ul className="mt-4 space-y-2.5 text-[12px] text-ink-soft">
              {["Member-scoped server queries", "Private and shared notes", "Revocable contact and group shares", "Audited admin access", "Content-validated image uploads", "CSV and vCard export"].map((item) => <li key={item} className="flex items-center gap-2"><Check size={13} className="text-brand-ink" /> {item}</li>)}
            </ul>
          </div>
        }
      />

      <Section>
        <SectionHeading eyebrow="Controls" title="What is actually in place." description="This page describes implementation choices, not certifications. No third-party security audit or compliance certification is claimed." />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {controls.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-line bg-surface p-4 shadow-xs">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Icon size={15} /></span>
              <h2 className="mt-3.5 text-[13px] font-semibold text-ink">{title}</h2>
              <p className="mt-1.5 text-[11.5px] leading-5 text-ink-muted">{text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Limits of this page" title="Honest boundaries." />
            <div className="mt-4 space-y-3 text-[12.5px] leading-6 text-ink-muted">
              <p>Contact Book does not claim SOC 2, ISO 27001, HIPAA or PCI certification. It does not claim end-to-end encryption. Transport security depends on the deployment environment.</p>
              <p>The application does not sell contact data or include third-party advertising or tracking pixels. The only image storage provider is the configured S3-compatible bucket.</p>
              <p>Administrators can inspect member records for operational support. Those actions are logged, but they are still privileged access. Do not store information in Contact Book that you would not want a platform administrator to see.</p>
            </div>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2.5 text-[11px] leading-5 text-warning">
              <CircleAlert size={14} className="mt-0.5 shrink-0" /> Security questions should be reported through the project issue tracker without including credentials or private data.
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-[14px] font-semibold text-ink">Privacy choices</h2>
            <dl className="mt-4 space-y-4 text-[12px]">
              {[
                ["Export", "Download contacts as CSV or vCard from the current view or a selection."],
                ["Delete", "Remove contacts, groups, companies, notes, shares and images. Deleted resources no longer count toward active quotas."],
                ["Share", "Invite a member explicitly, choose viewer or editor, and revoke access at any time."],
                ["Account closure", "Use the support channel so ownership and audit requirements can be confirmed."],
              ].map(([term, detail]) => (
                <div key={term}><dt className="font-medium text-ink">{term}</dt><dd className="mt-1 leading-5 text-ink-muted">{detail}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </Section>
      <CtaBand title="Privacy is a product decision." description="Start free, keep your notes private, and export your data whenever you need it." />
    </MarketingPage>
  );
}
