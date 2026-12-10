import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, desc, eq } from "drizzle-orm";
import { ArrowLeft, BriefcaseBusiness, ContactRound, LockKeyhole, Sparkles, UsersRound } from "lucide-react";
import { db } from "@/db";
import { companies, contactNotes, contacts, groupMembers, groups, userPreferences, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { listContacts } from "@/lib/contacts/repository";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MemberControls } from "@/components/admin/member-controls";
import { MemberSettingsPanel } from "@/components/admin/member-settings-panel";
import { MemberNotesManager } from "@/components/admin/member-notes-manager";
import { MemberSubscriptionPanel } from "@/components/admin/member-subscription-panel";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { PLAN_CATALOG } from "@/lib/subscriptions/plans";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "subscription", label: "Plan & usage" },
  { id: "contacts", label: "Contacts" },
  { id: "groups", label: "Groups" },
  { id: "companies", label: "Companies" },
  { id: "notes", label: "Notes" },
  { id: "settings", label: "Settings" },
] as const;
type Section = (typeof sections)[number]["id"];

export default async function AdminMemberDetailPage({ params, searchParams }: { params: Promise<{ memberId: string }>; searchParams: Promise<{ section?: string }> }) {
  const admin = await requireAdminPage();
  const [{ memberId }, query] = await Promise.all([params, searchParams]);
  const section: Section = sections.some((item) => item.id === query.section) ? query.section as Section : "overview";
  const [member] = await db.select({
    id: users.id, name: users.name, email: users.email, status: users.status, subscriptionPlan: users.subscriptionPlan,
    createdAt: users.createdAt, updatedAt: users.updatedAt, lastActiveAt: users.lastActiveAt,
    timezone: users.timezone,
  }).from(users).where(eq(users.id, memberId)).limit(1);
  if (!member) notFound();
  await recordAdminAction({ adminUsername: admin.username, action: "member.workspace_viewed", resourceType: "member", resourceId: memberId, affectedMemberId: memberId, metadata: { section } });
  const memberUsage = section === "subscription" ? await getMemberUsage(memberId) : null;

  let sectionContent: React.ReactNode;
  if (section === "subscription") {
    await recordAdminAction({ adminUsername: admin.username, action: "member.subscription_viewed", resourceType: "member_subscription", resourceId: memberId, affectedMemberId: memberId, metadata: { plan: member.subscriptionPlan } });
    sectionContent = <MemberSubscriptionPanel memberId={memberId} initialPlan={member.subscriptionPlan} usage={memberUsage!} />;
  } else if (section === "contacts") {
    const [data, companiesForMember] = await Promise.all([
      listContacts({ ownerId: memberId, page: 1, pageSize: 100 }),
      db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, memberId)).orderBy(companies.name),
    ]);
    await recordAdminAction({ adminUsername: admin.username, action: "member.contacts_viewed", resourceType: "member_contacts", resourceId: memberId, affectedMemberId: memberId, metadata: { returned: data.contacts.length } });
    sectionContent = <div><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Member contacts</h2><p className="mt-1 text-xs text-[var(--muted)]">{data.total} total · personal contact data view is audited.</p></div><Button asChild size="sm"><Link href={`/admin/contacts/new?memberId=${encodeURIComponent(memberId)}&returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=contacts`)}`}>Add contact</Link></Button></div>{data.contacts.length ? <Card className="overflow-hidden"><div className="table-scroll"><table className="w-full text-left"><thead><tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase text-[var(--muted)]"><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Company</th><th className="px-4 py-3">Birthday</th><th className="px-4 py-3" /></tr></thead><tbody className="divide-y divide-[var(--border)]">{data.contacts.map((contact) => <tr key={contact.id} className="hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><Link className="text-xs font-semibold hover:text-[var(--accent)]" href={`/admin/contacts/${contact.id}?returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=contacts`)}`}>{contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ")}</Link><p className="mt-1 text-[10px] text-[var(--muted)]">{contact.jobTitle || "Contact"}</p></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.phones[0]?.value || "—"}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.emails[0]?.value || "—"}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{companiesForMember.find((company) => company.id === contact.companyId)?.name ?? "—"}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.birthday || "—"}</td><td className="px-4 py-3 text-right"><Link className="text-xs font-semibold text-[var(--accent)]" href={`/admin/contacts/${contact.id}?returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=contacts`)}`}>Edit</Link></td></tr>)}</tbody></table></div></Card> : <Card className="p-8 text-center text-sm text-[var(--muted)]">No contacts have been created for this member yet.</Card>}</div>;
  } else if (section === "groups") {
    const rows = await db.select({ id: groups.id, name: groups.name, description: groups.description, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) }).from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, memberId)).groupBy(groups.id).orderBy(desc(groups.createdAt));
    await recordAdminAction({ adminUsername: admin.username, action: "member.groups_viewed", resourceType: "member_groups", resourceId: memberId, affectedMemberId: memberId, metadata: { returned: rows.length } });
    sectionContent = <div><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Member groups</h2><p className="mt-1 text-xs text-[var(--muted)]">{rows.length} groups · memberships are controlled by the member’s ownership.</p></div><Button asChild size="sm"><Link href={`/admin/groups/new?memberId=${encodeURIComponent(memberId)}`}>Add group</Link></Button></div>{rows.length ? <Card className="overflow-hidden"><div className="divide-y divide-[var(--border)]">{rows.map((group) => <Link key={group.id} href={`/admin/groups/${group.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--surface-subtle)]"><span className="min-w-0"><strong className="block truncate text-xs">{group.name}</strong><small className="mt-1 block truncate text-[10px] text-[var(--muted)]">{group.description || "No description"}</small></span><Badge variant="neutral">{group.contactCount} contacts</Badge></Link>)}</div></Card> : <Card className="p-8 text-center text-sm text-[var(--muted)]">No groups have been created for this member.</Card>}</div>;
  } else if (section === "companies") {
    const rows = await db.select({ id: companies.id, name: companies.name, industry: companies.industry, createdAt: companies.createdAt, contactsCount: count(contacts.id) }).from(companies).leftJoin(contacts, eq(contacts.companyId, companies.id)).where(eq(companies.ownerId, memberId)).groupBy(companies.id).orderBy(companies.name);
    await recordAdminAction({ adminUsername: admin.username, action: "member.companies_viewed", resourceType: "member_companies", resourceId: memberId, affectedMemberId: memberId, metadata: { returned: rows.length } });
    sectionContent = <div><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Member companies</h2><p className="mt-1 text-xs text-[var(--muted)]">{rows.length} organizations · details access is recorded.</p></div><Button asChild size="sm"><Link href={`/admin/companies/new?memberId=${encodeURIComponent(memberId)}&returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=companies`)}`}>Add company</Link></Button></div>{rows.length ? <Card className="overflow-hidden"><div className="divide-y divide-[var(--border)]">{rows.map((company) => <Link key={company.id} href={`/admin/companies/${company.id}?returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=companies`)}`} className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--surface-subtle)]"><span><strong className="block text-xs">{company.name}</strong><small className="mt-1 block text-[10px] text-[var(--muted)]">{company.industry || "Organization"}</small></span><Badge variant="neutral">{company.contactsCount} contacts</Badge></Link>)}</div></Card> : <Card className="p-8 text-center text-sm text-[var(--muted)]">No companies have been created for this member.</Card>}</div>;
  } else if (section === "notes") {
    const contactsData = await listContacts({ ownerId: memberId, page: 1, pageSize: 100 });
    sectionContent = <MemberNotesManager memberId={memberId} contacts={contactsData.contacts.map((contact) => ({ id: contact.id, name: contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ") }))} />;
  } else if (section === "settings") {
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, memberId)).limit(1);
    await recordAdminAction({ adminUsername: admin.username, action: "member.settings_viewed", resourceType: "member_settings", resourceId: memberId, affectedMemberId: memberId });
    sectionContent = <MemberSettingsPanel member={member} preferences={preferences ?? null} />;
  } else {
    const [contactCount, groupCount, companyCount, notesCount, latestContact] = await Promise.all([
      db.select({ value: count() }).from(contacts).where(eq(contacts.ownerId, memberId)),
      db.select({ value: count() }).from(groups).where(eq(groups.ownerId, memberId)),
      db.select({ value: count() }).from(companies).where(eq(companies.ownerId, memberId)),
      db.select({ value: count() }).from(contactNotes).innerJoin(contacts, eq(contacts.id, contactNotes.contactId)).where(and(eq(contactNotes.ownerId, memberId), eq(contacts.ownerId, memberId))),
      db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, createdAt: contacts.createdAt }).from(contacts).where(eq(contacts.ownerId, memberId)).orderBy(desc(contacts.createdAt)).limit(5),
    ]);
    const stats = [{ label: "Contacts", value: contactCount[0]?.value ?? 0, icon: ContactRound, section: "contacts" }, { label: "Groups", value: groupCount[0]?.value ?? 0, icon: UsersRound, section: "groups" }, { label: "Companies", value: companyCount[0]?.value ?? 0, icon: BriefcaseBusiness, section: "companies" }, { label: "Notes", value: notesCount[0]?.value ?? 0, icon: LockKeyhole, section: "notes" }, { label: "Plan", value: PLAN_CATALOG[member.subscriptionPlan].name, icon: Sparkles, section: "subscription" }];
    sectionContent = <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <Link href={`/admin/members/${memberId}?section=${stat.section}`} key={stat.label} className="rounded-2xl"><Card className="p-4 transition hover:border-[var(--accent)]"><div className="flex items-center justify-between text-xs text-[var(--muted)]"><span>{stat.label}</span><stat.icon size={15} /></div><p className="mt-3 text-2xl font-bold">{stat.value}</p></Card></Link>)}</div><div className="grid gap-4 lg:grid-cols-2"><Card className="p-5"><h2 className="text-sm font-semibold">Member account</h2><dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-[var(--muted)]">Registered</dt><dd className="mt-1 font-medium">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(member.createdAt)}</dd></div><div><dt className="text-[var(--muted)]">Last active</dt><dd className="mt-1 font-medium">{member.lastActiveAt ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(member.lastActiveAt) : "Never"}</dd></div><div><dt className="text-[var(--muted)]">Timezone</dt><dd className="mt-1 font-medium">{member.timezone}</dd></div><div><dt className="text-[var(--muted)]">Password</dt><dd className="mt-1 font-medium">Managed by Neon Auth</dd></div></dl></Card><Card className="overflow-hidden"><div className="border-b border-[var(--border)] p-5"><h2 className="text-sm font-semibold">Recently added contacts</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Member-owned personal records.</p></div>{latestContact.length ? <div className="divide-y divide-[var(--border)]">{latestContact.map((contact) => <Link key={contact.id} href={`/admin/contacts/${contact.id}?returnTo=${encodeURIComponent(`/admin/members/${memberId}?section=contacts`)}`} className="flex items-center justify-between gap-2 px-5 py-3 text-xs hover:bg-[var(--surface-subtle)]"><span>{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</span><span className="text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(contact.createdAt)}</span></Link>)}</div> : <div className="p-7 text-center text-xs text-[var(--muted)]">No contact records.</div>}</Card></div></div>;
  }

  const initials = member.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <PageContainer><div className="mb-4"><Button asChild variant="ghost" size="sm"><Link href="/admin/members"><ArrowLeft size={14} /> Back to members</Link></Button></div><PageHeader eyebrow="Member workspace · audited access" title={member.name} description={member.email} actions={<Badge variant={member.status === "active" ? "green" : "red"}>{member.status}</Badge>} /><div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="flex size-11 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">{initials || "M"}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{member.name}</p><p className="truncate text-xs text-[var(--muted)]">{member.email}</p></div><Badge variant={member.subscriptionPlan === "free" ? "green" : "amber"}>{PLAN_CATALOG[member.subscriptionPlan].name}</Badge><span className="text-[10px] text-[var(--muted)]">ID {member.id}</span></div><div className="mb-5"><MemberControls member={member} /></div><nav className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--border)]" aria-label="Member workspace sections">{sections.map((item) => <Link key={item.id} href={`/admin/members/${memberId}${item.id === "overview" ? "" : `?section=${item.id}`}`} aria-current={item.id === section ? "page" : undefined} className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${item.id === section ? "border-[var(--accent)] text-[var(--accent)]" : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"}`}>{item.label}</Link>)}</nav>{sectionContent}</PageContainer>;
}
