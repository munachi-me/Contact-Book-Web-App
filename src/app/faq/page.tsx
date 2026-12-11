import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CtaBand, FaqList, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about Contact Book accounts, Free plan limits, contacts, imports, exports, profile pictures, groups, birthdays, sharing, private notes, security, paid plans and deletion.",
};

const faqs = [
  { q: "How do I create an account?", a: "Open the registration page, enter your name, email address and a password of at least 12 characters. Your Free workspace is created immediately and becomes active without email verification or payment details." },
  { q: "What does the Free plan include?", a: "Free includes 100 contacts, 5 groups, 10 companies, 20 active sharing relationships, 10 pending invitations, 3 CSV imports and 3 vCard imports per calendar month, image uploads up to 2 MB, exports and birthday reminders." },
  { q: "What happens when I reach a Free limit?", a: "You can still open, edit, export and delete existing records. New actions that would exceed the limit are paused, and the affected page explains which limit applies and links to the plan comparison." },
  { q: "How do I add or edit a contact?", a: "Use Add contact from the directory or dashboard. A contact form supports names, job title, company, multiple phones, multiple emails, addresses, websites, social links, birthday, labels, groups, notes and a profile picture." },
  { q: "Can I import an existing address book?", a: "Yes. CSV and vCard imports are supported. A preview step lets you review the mapped fields before committing. A successful import counts once toward the monthly limit for its format." },
  { q: "Can I export my data?", a: "Yes. You can export the current contact view or selected contacts as CSV or vCard. Export is available on the Free plan and does not consume an import allowance." },
  { q: "What image types and sizes are supported?", a: "JPEG, PNG and WebP files up to 2 MB per image. The server validates the MIME type and the decoded file contents, then stores the image in private S3-compatible object storage under a random object key." },
  { q: "How do groups and companies differ?", a: "A group is a flexible collection of contacts. A company describes an organization and can have many contacts associated with it. A contact can belong to more than one group and to one company." },
  { q: "How do birthdays work?", a: "Add a birthday to a contact and it appears in the birthday calendar and upcoming list. Dates are displayed in the timezone saved in your preferences. Birthday reminders are included on Free." },
  { q: "How does contact sharing work?", a: "You invite a registered member by email to a contact or group and choose viewer or editor access. The recipient accepts the invitation before the record appears in their workspace. Active sharing relationships count toward your plan." },
  { q: "Are my notes private?", a: "Private notes are visible only to the contact owner. A note can be marked shared for a shared contact, but private notes are excluded from shared views. Administrator access to private notes is audited." },
  { q: "What security controls are in place?", a: "Member data is scoped to its owner on the server, sharing requires explicit permission, image uploads are validated, and sensitive administrator actions are recorded in an audit log. No certification or external audit is claimed." },
  { q: "Can I buy Plus or Pro today?", a: "No. Plus and Pro are shown as Coming Soon with indicative limits. There is no checkout, payment provider or client-side activation. No member can grant themselves a paid plan." },
  { q: "How do I delete my account or my data?", a: "You can delete individual contacts, groups, companies, notes, shares and images from the application. Account closure is handled through the support channel linked on the help page so ownership and audit requirements can be confirmed." },
];

export default function FaqPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="FAQ"
        title={<>Questions, answered <span className="font-serif font-normal italic text-brand-ink">plainly</span>.</>}
        description="The details about accounts, limits, imports, sharing and privacy. If something is not available yet, this page says so."
        actions={<><Button asChild size="lg"><Link href="/register">Start free <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/contact">Get help</Link></Button></>}
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.6fr_1.4fr]">
          <div>
            <SectionHeading eyebrow="Good to know" title="Before you start." />
            <div className="mt-4 space-y-2 text-[12px] text-ink-muted">
              <p><Link href="/pricing" className="font-medium text-brand-ink hover:underline">Compare plan limits</Link></p>
              <p><Link href="/security" className="font-medium text-brand-ink hover:underline">Read the security overview</Link></p>
              <p><Link href="/contact" className="font-medium text-brand-ink hover:underline">Find troubleshooting help</Link></p>
            </div>
          </div>
          <FaqList items={faqs} />
        </div>
      </Section>
      <CtaBand title="Still have a question?" description="The help page lists common fixes and the project support channel." />
    </MarketingPage>
  );
}
