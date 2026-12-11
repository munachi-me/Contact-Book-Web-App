import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowUpRight, BriefcaseBusiness, Cake, ChevronRight, Globe2, Mail, MapPin, Phone, Share2, Star, UsersRound } from "lucide-react";
import { db } from "@/db";
import { companies, groupMembers, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { getContactDetails } from "@/lib/contacts/repository";
import { displayName } from "@/lib/contacts/normalize";
import { PageContainer } from "@/components/ui/page-container";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { ContactDetailActions } from "@/components/member/contact-detail-actions";
import { ContactReminders, ContactTimeline } from "@/components/member/contact-timeline";
import { listContactTimeline } from "@/lib/contacts/timeline";
import { listContactReminders } from "@/lib/reminders";
import { getContactCustomValues, listCustomFields } from "@/lib/contacts/custom-fields";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const monthDayFormat = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" });

export default async function ContactDetailPage({ params }: { params: Promise<{ contactId: string }> }) {
  const member = await requireMember();
  const { contactId } = await params;
  const contact = await getContactDetails(contactId, member.id);
  if (!contact) notFound();
  const [company, groupRows, timeline, reminders, customFields, customValues] = await Promise.all([
    contact.companyId ? db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.id, contact.companyId)).limit(1) : Promise.resolve([]),
    contact.permission === "owner"
      ? db.select({ id: groups.id, name: groups.name, color: groups.color }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(and(eq(groupMembers.contactId, contactId), eq(groups.ownerId, member.id))).orderBy(asc(groups.name))
      : Promise.resolve([]),
    listContactTimeline(contactId, member.id),
    listContactReminders(contactId, member.id),
    listCustomFields(contact.ownerId),
    getContactCustomValues(contactId),
  ]);
  const name = displayName(contact);
  const addresses = contact.addresses.filter((address) => [address.line1, address.line2, address.city, address.region, address.country].some(Boolean));
  const companyName = company[0]?.name;

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Link href="/contacts" className="transition hover:text-ink">Contacts</Link>
        <ChevronRight size={12} />
        <span className="truncate font-medium text-ink-soft">{name}</span>
      </nav>

      <Card className="mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            {contact.imageKey ? (
              <Image src={`/api/contacts/${contact.id}/image`} alt={`${name} photo`} width={72} height={72} unoptimized className="size-16 shrink-0 rounded-xl border border-line object-cover sm:size-[72px]" />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-xl font-semibold text-ink-soft sm:size-[72px]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.035em] text-ink">{name}</h1>
                {contact.isFavorite ? <Badge variant="warning"><Star size={10} className="fill-warning" /> Favorite</Badge> : null}
                {contact.permission !== "owner" ? <Badge variant={contact.permission === "editor" ? "warning" : "brand"}>{contact.permission} access</Badge> : null}
              </div>
              <p className="mt-1 text-[12.5px] text-ink-muted">
                {contact.jobTitle || "Contact"}
                {companyName ? <> · <Link href={`/companies/${company[0].id}`} className="font-medium text-ink-soft hover:text-brand-ink">{companyName}</Link></> : null}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1">
                {contact.labels.map((label) => <Badge key={label} variant="neutral">{label}</Badge>)}
                {groupRows.map((group) => <Badge key={group.id} variant="outline"><UsersRound size={9} /> {group.name}</Badge>)}
              </div>
            </div>
          </div>
          <div className="shrink-0">
            <ContactDetailActions contactId={contact.id} contactName={name} permission={contact.permission} isFavorite={contact.isFavorite} />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Panel title="Ways to reach" description="Phone numbers, emails, and websites saved for this contact." bodyClassName="divide-y divide-line">
            {contact.phones.map((phone) => (
              <div key={phone.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Phone size={14} /></span>
                <div className="min-w-0 flex-1">
                  <a href={`tel:${phone.value}`} className="block truncate text-[12.5px] font-medium text-ink hover:text-brand-ink">{phone.value}</a>
                  <p className="text-[10px] capitalize text-ink-muted">{phone.label}</p>
                </div>
                <a href={`tel:${phone.value}`} className="text-[10.5px] font-medium text-brand-ink hover:underline">Call</a>
              </div>
            ))}
            {contact.emails.map((email) => (
              <div key={email.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Mail size={14} /></span>
                <div className="min-w-0 flex-1">
                  <a href={`mailto:${email.value}`} className="block truncate text-[12.5px] font-medium text-ink hover:text-brand-ink">{email.value}</a>
                  <p className="text-[10px] capitalize text-ink-muted">{email.label}</p>
                </div>
                <a href={`mailto:${email.value}`} className="text-[10.5px] font-medium text-brand-ink hover:underline">Email</a>
              </div>
            ))}
            {contact.website ? (
              <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Globe2 size={14} /></span>
                <a href={contact.website} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1 truncate text-[12.5px] font-medium text-brand-ink hover:underline">{contact.website}<ArrowUpRight size={12} /></a>
              </div>
            ) : null}
            {!contact.phones.length && !contact.emails.length && !contact.website ? (
              <p className="px-4 py-6 text-center text-[11.5px] text-ink-muted">No contact methods added yet.</p>
            ) : null}
          </Panel>

          {addresses.length ? (
            <Panel title="Addresses" bodyClassName="divide-y divide-line">
              {addresses.map((address, index) => (
                <div key={index} className="flex gap-3 px-4 py-3.5 sm:px-5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><MapPin size={14} /></span>
                  <div>
                    <Badge variant="outline" className="mb-1.5 capitalize">{address.label}</Badge>
                    <p className="text-[12px] leading-5 text-ink-soft">{[address.line1, address.line2, address.city, address.region, address.postalCode, address.country].filter(Boolean).join(", ")}</p>
                  </div>
                </div>
              ))}
            </Panel>
          ) : null}

          {contact.socialLinks.length ? (
            <Panel title="Social links">
              <div className="flex flex-wrap gap-2 p-4">
                {contact.socialLinks.map((link) => (
                  <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-ink-soft transition hover:border-brand/30 hover:text-brand-ink">
                    {link.platform} <ArrowUpRight size={11} />
                  </a>
                ))}
              </div>
            </Panel>
          ) : null}

          {customFields.length ? (
            <Panel title="Custom fields" description="Additional details configured for your contact book." bodyClassName="divide-y divide-line">
              {customFields.map((field) => (
                <div key={field.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[11.5px] text-ink-muted">{field.label}</dt>
                  <dd className="max-w-[60%] break-words text-right text-[11.5px] font-medium text-ink">{customValues[field.id] || "—"}</dd>
                </div>
              ))}
            </Panel>
          ) : null}

          <ContactTimeline contactId={contactId} entries={timeline?.entries ?? []} permission={contact.permission} currentMemberId={member.id} />

          <Panel title="Notes" description="Private and shared notes are separated at the data layer." bodyClassName="divide-y divide-line">
            {contact.notes.length ? contact.notes.map((note) => (
              <article key={note.id} className="px-4 py-3.5 sm:px-5">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <Badge variant={note.visibility === "private" ? "neutral" : "brand"}>{note.visibility === "private" ? "Private" : "Shared"}</Badge>
                  <time className="text-[10px] text-ink-muted">{dateFormat.format(note.createdAt)}</time>
                </div>
                <p className="whitespace-pre-wrap text-[12px] leading-6 text-ink-soft">{note.content}</p>
              </article>
            )) : (
              <div className="px-4 py-6 text-center">
                <p className="text-[11.5px] font-medium text-ink">No notes yet</p>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">Use “Add note” above to keep context that matters.</p>
              </div>
            )}
          </Panel>
        </div>

        <aside className="min-w-0 space-y-4">
          <Panel title="At a glance">
            <dl className="divide-y divide-line">
              {contact.birthday ? (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="flex items-center gap-2 text-[11.5px] text-ink-muted"><Cake size={13} /> Birthday</dt>
                  <dd className="text-[11.5px] font-medium text-ink">{contact.birthdayHasYear ? dateFormat.format(new Date(`${contact.birthday}T12:00:00Z`)) : monthDayFormat.format(new Date(`${contact.birthday}T12:00:00Z`))}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="flex items-center gap-2 text-[11.5px] text-ink-muted"><BriefcaseBusiness size={13} /> Company</dt>
                <dd className="max-w-40 truncate text-[11.5px] font-medium text-ink">{companyName || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="flex items-center gap-2 text-[11.5px] text-ink-muted"><UsersRound size={13} /> Groups</dt>
                <dd className="text-[11.5px] font-medium text-ink">{groupRows.length || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="flex items-center gap-2 text-[11.5px] text-ink-muted"><Star size={13} /> Favorite</dt>
                <dd className="text-[11.5px] font-medium text-ink">{contact.isFavorite ? "Yes" : "No"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="text-[11.5px] text-ink-muted">Added</dt>
                <dd className="text-[11.5px] font-medium text-ink">{dateFormat.format(contact.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="text-[11.5px] text-ink-muted">Updated</dt>
                <dd className="text-[11.5px] font-medium text-ink">{dateFormat.format(contact.updatedAt)}</dd>
              </div>
            </dl>
          </Panel>

          <ContactReminders contactId={contactId} reminders={reminders?.reminders ?? []} permission={contact.permission} />

          <Panel title="Sharing">
            <div className="p-4">
              {contact.permission === "owner" ? (
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Share2 size={14} /></span>
                  <div>
                    <p className="text-[11.5px] font-medium text-ink">You own this contact</p>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-ink-muted">Invite a member or review active relationships.</p>
                    <Link href="/shared/by-me" className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-medium text-brand-ink hover:underline">Manage sharing <ArrowUpRight size={11} /></Link>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Share2 size={14} /></span>
                  <div>
                    <p className="text-[11.5px] font-medium text-ink">Shared with you</p>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-ink-muted">Access can be changed or revoked by the owner at any time.</p>
                    <Badge variant={contact.permission === "editor" ? "warning" : "brand"} className="mt-2">{contact.permission} access</Badge>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {groupRows.length ? (
            <Panel title="Groups">
              <div className="flex flex-wrap gap-1.5 p-4">
                {groupRows.map((group) => (
                  <Link key={group.id} href={`/groups/${group.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2/50 px-2.5 py-1.5 text-[11px] font-medium text-ink-soft transition hover:border-brand/30 hover:text-brand-ink">
                    <UsersRound size={11} /> {group.name}
                  </Link>
                ))}
              </div>
            </Panel>
          ) : null}
        </aside>
      </div>
    </PageContainer>
  );
}
