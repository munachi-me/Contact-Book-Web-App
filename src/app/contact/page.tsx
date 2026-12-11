import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Bug, ExternalLink, KeyRound, LifeBuoy, ShieldCheck } from "lucide-react";
import { MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Help & contact",
  description: "Help with Contact Book accounts, contacts, imports, exports, sharing and image uploads, plus the project support channel.",
};

const helpLinks = [
  { href: "/faq", label: "Read the FAQ", detail: "Accounts, limits, imports, sharing, photos and deletion.", icon: BookOpen },
  { href: "/security", label: "Security overview", detail: "How account isolation, notes and image storage work.", icon: ShieldCheck },
  { href: "/pricing", label: "Plan limits", detail: "See every Free limit and the planned paid tiers.", icon: LifeBuoy },
];

const fixes = [
  { title: "I cannot sign in", detail: "Confirm the email address and password. If this server has not been configured with member authentication, sign-in will show a configuration notice rather than accepting a password. Administrator accounts use a separate login." },
  { title: "A contact cannot be created", detail: "Check whether the Free plan contact limit has been reached. Existing contacts remain editable and exportable. Delete a record you no longer need or compare plans from the usage page." },
  { title: "An import was rejected", detail: "CSV and vCard files must use supported fields and remain within the monthly import allowance. Review the preview before committing, and correct malformed rows in the source file." },
  { title: "An image upload failed", detail: "Use JPEG, PNG or WebP at 2 MB or less. The server checks the actual file content, not only the extension. Replace the image rather than uploading a second member profile photo." },
  { title: "A shared contact is missing", detail: "Sharing begins with an invitation. The recipient must accept it before the record appears. The owner can revoke a share at any time." },
  { title: "My theme did not persist", detail: "Choose Light, Dark or System in Preferences. The setting is stored with your account; a browser with local storage disabled may need a refresh." },
];

export default function ContactPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Help & contact"
        title={<>A direct path to <span className="font-serif font-normal italic text-brand-ink">help</span>.</>}
        description="Start with the guides below. If the issue is not covered, use the project support channel. There is no fake contact form on this page and no email address is invented."
        actions={<><Button asChild size="lg"><Link href="/faq">Read the FAQ <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/security">Security details</Link></Button></>}
      />

      <Section>
        <div className="grid gap-3 sm:grid-cols-3">
          {helpLinks.map(({ icon: Icon, href, label, detail }) => (
            <Link key={href} href={href} className="lift rounded-xl border border-line bg-surface p-4 shadow-xs">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Icon size={15} /></span>
              <h2 className="mt-3.5 text-[13px] font-semibold text-ink">{label}</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-ink-muted">{detail}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink">Open <ArrowRight size={11} /></span>
            </Link>
          ))}
        </div>
      </Section>

      <Section tone="surface">
        <SectionHeading eyebrow="Troubleshooting" title="Common fixes." description="These checks resolve most account and data questions without needing to contact anyone." />
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {fixes.map((fix) => (
            <article key={fix.title} className="rounded-xl border border-line bg-surface p-4">
              <h2 className="text-[12.5px] font-semibold text-ink">{fix.title}</h2>
              <p className="mt-1.5 text-[11.5px] leading-5 text-ink-muted">{fix.detail}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section>
        <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr]">
          <div>
            <SectionHeading eyebrow="Support channel" title="Use the project issue tracker." description="Contact Book is an open software project. Support requests, bug reports and account-closure requests can be submitted through the repository issue tracker so they are visible and trackable." />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild><a href="https://github.com/munachi-me/Contact-Book-Web-App/issues" target="_blank" rel="noreferrer">Open an issue <ExternalLink size={14} /></a></Button>
              <Button asChild variant="secondary"><a href="https://github.com/munachi-me/Contact-Book-Web-App" target="_blank" rel="noreferrer">View repository</a></Button>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-ink"><Bug size={14} className="text-brand-ink" /> Before opening an issue</div>
            <ul className="mt-3 space-y-2 text-[11.5px] leading-5 text-ink-muted">
              <li>Check the FAQ and the relevant page for a quota or permission message.</li>
              <li>Do not include passwords, API keys, private notes or exported personal data.</li>
              <li>Describe the page, the action, the expected result and the actual result.</li>
              <li>For image problems, include the file type and size, not the image itself.</li>
            </ul>
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-[10.5px] leading-5 text-ink-muted">
              <KeyRound size={13} className="mt-0.5 shrink-0 text-brand-ink" /> Account credentials are never requested through the issue tracker.
            </div>
          </div>
        </div>
      </Section>
    </MarketingPage>
  );
}
