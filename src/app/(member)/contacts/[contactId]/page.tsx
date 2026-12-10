import { notFound } from "next/navigation";
import Image from "next/image";
import { and, asc, eq } from "drizzle-orm";
import { ArrowUpRight, Cake, ContactRound, Globe2, Mail, MapPin, Phone, Share2, BriefcaseBusiness } from "lucide-react";
import { db } from "@/db";
import { companies, groupMembers, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { getContactDetails } from "@/lib/contacts/repository";
import { displayName } from "@/lib/contacts/normalize";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ContactDetailActions } from "@/components/member/contact-detail-actions";

export default async function ContactDetailPage({ params }: { params: Promise<{ contactId: string }> }) {
  const member = await requireMember();
  const { contactId } = await params;
  const contact = await getContactDetails(contactId, member.id);
  if (!contact) notFound();
  const [company, groupRows] = await Promise.all([
    contact.companyId ? db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.id, contact.companyId)).limit(1) : Promise.resolve([]),
    contact.permission === "owner" ? db.select({ id: groups.id, name: groups.name, color: groups.color }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(and(eq(groupMembers.contactId, contactId), eq(groups.ownerId, member.id))).orderBy(asc(groups.name)) : Promise.resolve([]),
  ]);
  const name = displayName(contact);
  const addresses = contact.addresses.filter((address) => [address.line1, address.line2, address.city, address.region, address.country].some(Boolean));
  return <PageContainer>
    <PageHeader eyebrow="Contact details" title={name} icon={ContactRound} description={contact.jobTitle ? `${contact.jobTitle}${company[0]?.name ? ` · ${company[0].name}` : ""}` : company[0]?.name || "Personal contact"} actions={contact.permission !== "owner" ? <Badge variant={contact.permission === "editor" ? "amber" : "blue"}>{contact.permission} access</Badge> : undefined} />
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-5">
        <Card className="p-5 sm:p-6"><div className="flex items-start gap-4">{contact.imageKey ? <Image src={`/api/contacts/${contact.id}/image`} alt={`${name} photo`} width={56} height={56} unoptimized className="size-14 shrink-0 rounded-2xl object-cover" /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-lg font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span>}<div className="min-w-0 flex-1"><p className="text-xl font-bold tracking-tight">{name}</p><p className="mt-1 text-xs text-[var(--muted)]">{contact.jobTitle || ""}{contact.jobTitle && company[0]?.name ? " at " : ""}{company[0]?.name || ""}</p><div className="mt-3 flex flex-wrap gap-1.5">{contact.isFavorite ? <Badge variant="amber">Favorite</Badge> : null}{contact.labels.map((label) => <Badge key={label}>{label}</Badge>)}{groupRows.map((group) => <Badge key={group.id} variant="outline">{group.name}</Badge>)}</div></div></div></Card>
        <Card className="overflow-hidden"><div className="border-b border-[var(--border)] px-5 py-4"><h2 className="text-sm font-semibold">Ways to reach</h2></div><div className="divide-y divide-[var(--border)]">
          {contact.phones.length ? contact.phones.map((phone) => <div key={phone.id} className="flex items-center gap-3 px-5 py-3.5"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><Phone size={16} /></span><div className="min-w-0 flex-1"><a href={`tel:${phone.value}`} className="text-sm font-medium hover:text-[var(--accent)]">{phone.value}</a><p className="mt-0.5 text-[10px] capitalize text-[var(--muted)]">{phone.label}</p></div></div>) : null}
          {contact.emails.map((email) => <div key={email.id} className="flex items-center gap-3 px-5 py-3.5"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><Mail size={16} /></span><div className="min-w-0 flex-1"><a href={`mailto:${email.value}`} className="break-all text-sm font-medium hover:text-[var(--accent)]">{email.value}</a><p className="mt-0.5 text-[10px] capitalize text-[var(--muted)]">{email.label}</p></div></div>)}
          {contact.website ? <div className="flex items-center gap-3 px-5 py-3.5"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><Globe2 size={16} /></span><a href={contact.website} target="_blank" rel="noreferrer" className="break-all text-sm font-medium text-[var(--accent)] hover:underline">{contact.website}<ArrowUpRight size={13} className="ml-1 inline" /></a></div> : null}
          {!contact.phones.length && !contact.emails.length && !contact.website ? <p className="px-5 py-5 text-xs text-[var(--muted)]">No contact methods added.</p> : null}
        </div></Card>
        {addresses.length ? <Card className="overflow-hidden"><div className="border-b border-[var(--border)] px-5 py-4"><h2 className="text-sm font-semibold">Addresses</h2></div><div className="divide-y divide-[var(--border)]">{addresses.map((address, index) => <div key={index} className="flex gap-3 px-5 py-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><MapPin size={16} /></span><div><Badge variant="outline" className="mb-2 capitalize">{address.label}</Badge><p className="text-xs leading-5 text-[var(--text)]">{[address.line1, address.line2, address.city, address.region, address.postalCode, address.country].filter(Boolean).join(", ")}</p></div></div>)}</div></Card> : null}
        {contact.socialLinks.length ? <Card className="p-5"><h2 className="mb-3 text-sm font-semibold">Social links</h2><div className="flex flex-wrap gap-2">{contact.socialLinks.map((link) => <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]">{link.platform}<ArrowUpRight size={13} /></a>)}</div></Card> : null}
        {contact.notes.length ? <Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="text-sm font-semibold">Notes</h2><p className="mt-1 text-[10px] text-[var(--muted)]">Private and explicitly shared notes are separated.</p></div></div><div className="space-y-3 p-4">{contact.notes.map((note) => <article key={note.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"><div className="mb-2 flex items-center justify-between"><Badge variant={note.visibility === "private" ? "neutral" : "blue"}>{note.visibility === "private" ? "Private" : "Shared"}</Badge><time className="text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(note.createdAt)}</time></div><p className="whitespace-pre-wrap text-xs leading-6">{note.content}</p></article>)}</div></Card> : null}
      </div>
      <aside className="space-y-4"><ContactDetailActions contactId={contact.id} contactName={name} permission={contact.permission} isFavorite={contact.isFavorite} />
        {contact.birthday ? <Card className="p-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-300"><Cake size={17} /></span><div><p className="text-xs font-semibold">Birthday</p><p className="mt-1 text-[11px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { month: "long", day: "numeric", timeZone: member.timezone }).format(new Date(`${contact.birthday}T12:00:00Z`))}</p></div></div></Card> : null}
        {company[0] ? <Card className="p-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><BriefcaseBusiness size={17} /></span><div className="min-w-0"><p className="text-[10px] text-[var(--muted)]">Company</p><p className="truncate text-xs font-semibold">{company[0].name}</p></div></div></Card> : null}
        {contact.permission !== "owner" ? <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[10px] leading-5 text-[var(--muted)]"><Share2 size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />Shared contact access can be revoked by its owner at any time.</div> : null}
      </aside>
    </div>
  </PageContainer>;
}
