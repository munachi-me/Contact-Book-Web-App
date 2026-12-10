import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Cake, ContactRound, Plus, Share2, Star, UsersRound } from "lucide-react";
import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { companies, contactShares, contacts, groups, shareInvitations } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { listContacts } from "@/lib/contacts/repository";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { MemberUsageCard } from "@/components/subscriptions/usage-components";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export default async function DashboardPage() {
  const member = await requireMember();
  const [contactCount, groupCount, companyCount, sharesWithMe, sharesByMe, pendingInvitations, recent, favorites, birthdays, usage] = await Promise.all([
    db.select({ value: count() }).from(contacts).where(eq(contacts.ownerId, member.id)),
    db.select({ value: count() }).from(groups).where(eq(groups.ownerId, member.id)),
    db.select({ value: count() }).from(companies).where(eq(companies.ownerId, member.id)),
    db.select({ value: count() }).from(contactShares).where(eq(contactShares.recipientId, member.id)),
    db.select({ value: count() }).from(contactShares).where(eq(contactShares.ownerId, member.id)),
    db.select({ value: count() }).from(shareInvitations).where(and(eq(shareInvitations.status, "pending"), sql`lower(${shareInvitations.recipientEmail}) = ${member.email.toLowerCase()}`)),
    listContacts({ ownerId: member.id, page: 1, pageSize: 5 }),
    listContacts({ ownerId: member.id, favorite: true, page: 1, pageSize: 4 }),
    loadBirthdayDashboard(member.id),
    getMemberUsage(member.id),
  ]);
  const stats = [
    { label: "Contacts", value: contactCount[0]?.value ?? 0, icon: ContactRound, href: "/contacts", sub: "People in your book" },
    { label: "Groups", value: groupCount[0]?.value ?? 0, icon: UsersRound, href: "/groups", sub: "Organized your way" },
    { label: "Companies", value: companyCount[0]?.value ?? 0, icon: BriefcaseBusiness, href: "/companies", sub: "Work connections" },
    { label: "Shared with you", value: sharesWithMe[0]?.value ?? 0, icon: Share2, href: "/shared/with-me", sub: `${sharesByMe[0]?.value ?? 0} shared by you` },
  ];
  return <PageContainer>
    <PageHeader eyebrow="Your space" title={`Good morning, ${member.name.split(" ")[0]}`} description="A clear view of your contacts, connections, and the details worth remembering." actions={<Button asChild><Link href="/contacts/new"><Plus size={16} /> Add contact</Link></Button>} />
    {(pendingInvitations[0]?.value ?? 0) > 0 ? <Link href="/invitations" className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-[var(--accent-soft)] px-4 py-3.5 transition hover:brightness-[.98] dark:border-blue-900"><span className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--accent)]"><Share2 size={17} /></span><span><strong className="block text-sm">You have {pendingInvitations[0]?.value} pending invitation{pendingInvitations[0]?.value === 1 ? "" : "s"}</strong><small className="mt-0.5 block text-xs text-[var(--muted)]">Review shared contacts and groups waiting for your response.</small></span></span><ArrowRight size={17} className="shrink-0 text-[var(--accent)]" /></Link> : null}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, icon: Icon, href, sub }) => <Link key={label} href={href} className="group"><Card className="h-full p-5 transition duration-150 group-hover:-translate-y-0.5 group-hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-[var(--muted)]">{label}</span><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Icon size={17} /></span></div><p className="mt-4 text-[32px] font-bold tracking-tight">{value}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{sub}</p></Card></Link>)}
    </div>
    <div className="mt-5"><MemberUsageCard usage={usage} plan={member.subscriptionPlan} compact /></div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.22fr_0.78fr]">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="text-sm font-semibold">Recently updated</h2><p className="mt-1 text-[11px] text-[var(--muted)]">A quick way back to your latest details</p></div><Button asChild variant="ghost" size="sm"><Link href="/contacts">All contacts <ArrowRight size={14} /></Link></Button></div>
        {recent.contacts.length ? <div className="divide-y divide-[var(--border)]">{recent.contacts.map((contact) => <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-[var(--surface-subtle)]"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</strong><small className="mt-1 block truncate text-[10px] text-[var(--muted)]">{contact.jobTitle || contact.phones[0]?.value || contact.emails[0]?.value || "Contact details"}</small></span><span className="hidden text-[10px] text-[var(--muted)] sm:block">{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(contact.updatedAt)}</span></Link>)}</div> : <div className="p-5"><EmptyState icon={ContactRound} title="Your contact book is ready" description="Add your first contact to keep the important details in one place." action={<Button asChild size="sm"><Link href="/contacts/new"><Plus size={14} /> Add first contact</Link></Button>} /></div>}
      </Card>
      <div className="space-y-5">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="text-sm font-semibold">Next birthdays</h2><p className="mt-1 text-[11px] text-[var(--muted)]">A thoughtful reminder, in your timezone</p></div><Button asChild variant="ghost" size="sm"><Link href="/birthdays">Calendar <ArrowRight size={14} /></Link></Button></div>
          {birthdays.todayBirthdays.length || birthdays.upcomingBirthdays.length ? <div className="divide-y divide-[var(--border)]">{[...birthdays.todayBirthdays, ...birthdays.upcomingBirthdays].slice(0, 4).map((contact) => <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-5 py-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[#fff1de] text-[#b27625]"><Cake size={17} /></span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</strong><small className="text-[10px] text-[var(--muted)]">{contact.daysUntil === 0 ? "Today" : `In ${contact.daysUntil} day${contact.daysUntil === 1 ? "" : "s"}`}</small></span><Badge variant={contact.daysUntil === 0 ? "amber" : "neutral"}>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: birthdays.timezone }).format(new Date(`${contact.date}T12:00:00Z`))}</Badge></Link>)}</div> : <div className="px-5 py-7 text-center"><Cake size={20} className="mx-auto text-[var(--muted)]" /><p className="mt-2 text-xs font-semibold">No birthdays coming up</p><p className="mt-1 text-[10px] text-[var(--muted)]">Add a birthday to any contact to see reminders here.</p></div>}
        </Card>
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="flex items-center gap-2 text-sm font-semibold"><Star size={15} className="fill-amber-400 text-amber-400" /> Favorites</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Your go-to people</p></div><Link href="/contacts?favorite=true" className="text-[11px] font-semibold text-[var(--accent)] hover:underline">View all</Link></div>
          {favorites.contacts.length ? <div className="flex flex-wrap gap-2 p-4">{favorites.contacts.map((contact) => <Link key={contact.id} href={`/contacts/${contact.id}`} className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)]">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</Link>)}</div> : <p className="px-5 py-5 text-xs text-[var(--muted)]">Mark people as favorites for quick access.</p>}
        </Card>
      </div>
    </div>
  </PageContainer>;
}
