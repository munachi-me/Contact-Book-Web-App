import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { MarketingPage, PageHero, Section } from "@/components/marketing/page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Contact Book 2.0 collects, stores, shares and deletes account, contact, note and image data.",
};

const sections = [
  { title: "1. Who this policy covers", body: "Contact Book 2.0 is a contact-management application. This policy describes the data handled when you create an account, add contacts, upload images, share a record or contact support. The legal operator and formal postal contact must be confirmed by the project owner before a commercial launch." },
  { title: "2. Information you provide", body: "Account data includes your name, email address, a password credential managed by the configured authentication provider, a timezone and theme preference. Contact data includes the names, phone numbers, email addresses, addresses, social links, job titles, companies, groups, birthdays, notes, profile images and sharing relationships you choose to add." },
  { title: "3. Information created by using the service", body: "The application records activity entries for actions such as creating or updating a contact, accepting a share or changing settings. Administrator actions receive a separate audit entry. The service does not include third-party advertising or tracking pixels." },
  { title: "4. How the data is stored", body: "Structured account and contact data is stored in PostgreSQL. Profile and contact images are stored in the configured private S3-compatible object store. PostgreSQL stores the object key and related metadata, not the image binary. The application uses one database and one storage provider; it does not create a second hidden data store." },
  { title: "5. Why the data is used", body: "Data is used to provide the contact directory, authenticate members, calculate plan usage, enforce server-side quotas, display birthdays, operate explicit sharing, provide exports, and keep an auditable record of administrative access. Data is not sold and is not used for advertising." },
  { title: "6. Sharing", body: "A contact or group is visible to another member only after the owner sends an invitation and the recipient accepts it, or after the owner creates a direct share through the supported workflow. Private notes remain owner-only. Access can be revoked by the owner. Administrators can access member records for support; those accesses are audited." },
  { title: "7. Service providers", body: "The deployment uses a PostgreSQL database for accounts and application data, and an S3-compatible object store for images. Member authentication runs inside the application; no external identity provider is required. The exact providers are determined by the environment configuration of the deployment you use. Contact Book does not introduce a separate payment provider while paid plans remain Coming Soon." },
  { title: "8. Retention and deletion", body: "Records remain until you delete them or the account is closed. Deleting a contact, group, company, note or share removes it from active use and restores the corresponding quota. Obsolete images are deleted from object storage when their owner or resource is permanently removed. Backup retention, if configured by the hosting provider, is outside the application's direct control." },
  { title: "9. Your choices", body: "You can edit account and contact data, change theme and timezone preferences, export contacts as CSV or vCard, revoke shares, and delete records from the application. Signed-in members can close their own account from Settings → Security after confirming their current password." },
  { title: "10. Security", body: "The application scopes data queries to the authenticated member, separates private and shared notes, validates image uploads, and records sensitive administrator actions. No security certification or end-to-end encryption claim is made. See the security page for the implemented controls and their boundaries." },
  { title: "11. Children", body: "Contact Book is intended for general professional and personal use. It is not designed for children under 13, and the project does not knowingly collect their personal information." },
  { title: "12. Changes and contact", body: "This policy may change as the product develops. Material changes should be reflected on this page with a new update date. Privacy questions can be raised through the project issue tracker without including private data." },
];

export default function PrivacyPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Privacy"
        title={<>Your data, described <span className="font-serif font-normal italic text-brand-ink">plainly</span>.</>}
        description="What Contact Book stores, why it stores it, who can see it, and how to remove it. This policy describes the current application; it is not a claim of legal certification."
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.55fr_1.45fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Last updated</p>
            <p className="mt-1 text-[12.5px] text-ink-soft">10 December 2026</p>
            <div className="mt-5 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2.5 text-[10.5px] leading-5 text-warning">
              Owner input required: legal entity name, formal contact address and governing jurisdiction. These details are intentionally not invented.
            </div>
            <div className="mt-5 space-y-2 text-[11.5px]">
              <Link href="/security" className="block font-medium text-brand-ink hover:underline">Security overview</Link>
              <Link href="/terms" className="block font-medium text-brand-ink hover:underline">Terms of service</Link>
              <a href="https://github.com/munachi-me/Contact-Book-Web-App/issues" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-ink hover:underline">Privacy questions <ExternalLink size={10} /></a>
            </div>
          </aside>
          <div className="space-y-7">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{section.title}</h2>
                <p className="mt-2 text-[12.5px] leading-7 text-ink-muted">{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </Section>
    </MarketingPage>
  );
}
