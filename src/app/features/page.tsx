import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Cake,
  Camera,
  ContactRound,
  FileInput,
  LockKeyhole,
  Mail,
  MapPin,
  Moon,
  Share2,
  Star,
  UsersRound,
} from "lucide-react";
import { AppPreview, BirthdaysPreview, ContactPreview, GroupsPreview, SharingPreview } from "@/components/marketing/app-preview";
import { CheckList, CtaBand, MarketingPage, PageHero, Section, SectionHeading } from "@/components/marketing/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Features",
  description: "What Contact Book 2.0 includes today: contacts, groups, companies, birthdays, sharing, private notes, imports, exports, profile pictures and themes.",
};

const features = [
  { icon: ContactRound, title: "Contact management", text: "Keep names, phone numbers, email addresses, job titles, websites and addresses together in one readable profile." },
  { icon: Mail, title: "Multiple phones and emails", text: "Store more than one number or address per person. Choose the primary detail without losing the rest." },
  { icon: UsersRound, title: "Groups that stay useful", text: "Build small collections for work, clients, family or a project. Search them and open every member from one place." },
  { icon: MapPin, title: "Company context", text: "Connect people to companies and keep industry, website and location details attached to the organization." },
  { icon: Star, title: "Favorites", text: "Mark the people you return to most and find them from the dashboard or the directory filters." },
  { icon: Cake, title: "Birthday tracking", text: "Add a birthday once and see upcoming dates in your timezone on the dashboard and calendar view." },
  { icon: Share2, title: "Contact sharing", text: "Invite a registered member to a contact or group with viewer or editor access. Revoke access whenever you choose." },
  { icon: LockKeyhole, title: "Private notes", text: "Keep context in notes that stay private by default, or mark a note as shared when you choose to." },
  { icon: FileInput, title: "CSV import and export", text: "Preview a CSV before committing it. Export the current view or selected records without lock-in." },
  { icon: FileInput, title: "vCard support", text: "Import vCard files and export contact details for use in another address book." },
  { icon: Camera, title: "Profile pictures", text: "Add a photo to a contact or your own profile. Images are validated and stored outside PostgreSQL." },
  { icon: Moon, title: "Light and dark themes", text: "Follow your system theme or choose light or dark explicitly. The interface uses the same tokens throughout." },
];

export default function FeaturesPage() {
  return (
    <MarketingPage>
      <PageHero
        eyebrow="Features"
        title={<>The details that make people, <span className="font-serif font-normal italic text-brand-ink">people</span>.</>}
        description="Contact Book is intentionally focused. These are the capabilities that exist today — no imaginary roadmap, no features that only appear in a screenshot."
        actions={<><Button asChild size="lg"><Link href="/register">Start free <ArrowRight size={15} /></Link></Button><Button asChild size="lg" variant="secondary"><Link href="/product-tour">See the tour</Link></Button></>}
        aside={<AppPreview />}
      />

      <Section>
        <SectionHeading eyebrow="Everything included" title="Useful by default." description="Every feature below is available on the Free plan today. Paid tiers are still in design." />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title} className="lift rounded-xl border border-line bg-surface p-4 shadow-xs">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Icon size={15} /></span>
              <h2 className="mt-3.5 text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
              <p className="mt-1.5 text-[12px] leading-5 text-ink-muted">{text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="The directory" title="A list you can actually read." description="Names and faces lead. Search, filters, favorites, sorting and a grid option stay available without taking over the page." />
            <div className="mt-5"><CheckList items={["Search names, phones and emails", "Filter by group, company or favorites", "Sort by name, recently updated or recently added", "Select rows for export, groups or bulk deletion"]} /></div>
          </div>
          <div className="min-w-0"><ContactPreview /></div>
        </div>
      </Section>

      <Section>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 min-w-0 lg:order-1"><GroupsPreview /></div>
          <div className="order-1 lg:order-2">
            <SectionHeading eyebrow="Organization" title="Groups and companies, side by side." description="Organize people without copying them. A contact can belong to a group and a company while keeping one source of truth." />
            <div className="mt-5"><CheckList items={["Create and edit groups", "Add or remove contacts from a group", "Company website, industry and location", "Shared groups respect viewer or editor access"]} /></div>
          </div>
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Relationships" title="Remember the dates." description="Birthdays are part of a contact, not a separate calendar product. Contact Book surfaces the next dates in your local timezone." />
            <div className="mt-5"><CheckList items={["Upcoming birthday list on the dashboard", "Calendar and list views", "Today and next-30-days grouping", "Timezone-aware date display"]} /></div>
          </div>
          <div className="min-w-0"><BirthdaysPreview /></div>
        </div>
      </Section>

      <Section>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 min-w-0 lg:order-1"><SharingPreview /></div>
          <div className="order-1 lg:order-2">
            <SectionHeading eyebrow="Sharing" title="Share a person, not your whole book." description="Invite a registered member to a single contact or a group. You choose viewer or editor access, and every share can be revoked." />
            <div className="mt-5"><CheckList items={["Explicit invitations and acceptance", "Viewer or editor permissions", "Private notes stay private", "Active shares count toward your plan"]} /></div>
          </div>
        </div>
      </Section>

      <CtaBand title="Keep the details worth keeping." description="Start with 100 contacts, groups, companies, photos, imports and exports on the Free plan." />
    </MarketingPage>
  );
}
