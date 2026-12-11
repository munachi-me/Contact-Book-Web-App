import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage, PageHero, Section } from "@/components/marketing/page";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "Terms for using Contact Book 2.0: account responsibility, acceptable use, Free limits, data ownership, sharing, availability, suspension and future paid plans.",
};

const sections = [
  { title: "1. Agreement", body: "By creating an account or using Contact Book 2.0, you agree to these terms. If you do not agree, do not use the service. The legal operator, formal address and governing jurisdiction must be supplied by the project owner before commercial launch; they are not fabricated on this page." },
  { title: "2. Accounts", body: "You must provide accurate account information and keep your password confidential. You are responsible for activity performed through your account. Administrator accounts are separate and may only be used by authorised operators." },
  { title: "3. Acceptable use", body: "Do not use Contact Book to store or share unlawful content, to harass or harm another person, to attempt unauthorised access, to bypass quotas or permissions, to scrape other members' data, or to interfere with the service. Do not upload malware or images you do not have the right to use." },
  { title: "4. Contact data and ownership", body: "You retain responsibility for the contacts, notes, images and other content you add. You confirm that you have the right to store and share that information. Contact Book does not claim ownership of your contact records. The service needs a limited licence to store, process and display the content in order to operate the product." },
  { title: "5. Free plan limits", body: "The Free plan currently allows 100 contacts, 5 groups, 10 companies, 20 active sharing relationships, 10 pending invitations, 3 CSV imports and 3 vCard imports per UTC month, and images up to 2 MB. Limits are enforced by the server. Reaching a limit does not remove access to existing records; it prevents new actions that would exceed the limit." },
  { title: "6. Sharing", body: "Sharing is explicit. You choose the recipient and the permission level. You are responsible for reviewing who has access and revoking it when appropriate. Private notes are not included in shared views. An administrator can access records for support, and that access is audited." },
  { title: "7. Availability and changes", body: "The service is provided on an as-is basis. Features may change, and downtime may occur. Contact Book does not guarantee uninterrupted availability or permanent retention. Export important data when you need a copy." },
  { title: "8. Suspension and deletion", body: "Accounts or content may be suspended or removed for abuse, security risk, legal requirements or violation of these terms. You may delete individual records at any time. Account closure is handled through the support channel so ownership and audit requirements can be confirmed." },
  { title: "9. Paid plans", body: "Plus and Pro are Coming Soon. Their displayed limits are indicative, not final. No payment provider or checkout exists in this release. No member can activate a paid plan from the browser, and no subscription is created by viewing the pricing page." },
  { title: "10. Disclaimers", body: "To the extent permitted by applicable law, the service is provided without warranties of merchantability, fitness for a particular purpose or non-infringement. Contact Book does not provide legal, financial or professional advice. Nothing on this page creates a certification or service-level guarantee." },
  { title: "11. Contact", body: "Questions about these terms can be raised through the project issue tracker. Do not include passwords, API keys or private contact data in a public issue." },
];

export default function TermsPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Terms"
        title={<>Clear terms for a <span className="font-serif font-normal italic text-brand-ink">simple</span> product.</>}
        description="The rules for using Contact Book, what you own, how limits work, and what happens when paid plans eventually become available."
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.55fr_1.45fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Last updated</p>
            <p className="mt-1 text-[12.5px] text-ink-soft">10 December 2026</p>
            <div className="mt-5 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2.5 text-[10.5px] leading-5 text-warning">
              Owner input required: legal entity, formal address and governing law. These details are intentionally left for the owner rather than invented.
            </div>
            <div className="mt-5 space-y-2 text-[11.5px]">
              <Link href="/privacy" className="block font-medium text-brand-ink hover:underline">Privacy policy</Link>
              <Link href="/security" className="block font-medium text-brand-ink hover:underline">Security overview</Link>
              <Link href="/pricing" className="block font-medium text-brand-ink hover:underline">Plan limits</Link>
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
