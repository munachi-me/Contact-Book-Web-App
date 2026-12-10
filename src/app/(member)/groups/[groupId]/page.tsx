import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowUpRight, ContactRound, UsersRound } from "lucide-react";
import { db } from "@/db";
import { contacts, groupMembers, groupShares, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { GroupEditor } from "@/components/member/group-forms";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const member = await requireMember();
  const { groupId } = await params;
  const [ownedGroup] = await db.select().from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, member.id))).limit(1);
  if (ownedGroup) {
    const [allContacts, memberships] = await Promise.all([
      db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName }).from(contacts).where(eq(contacts.ownerId, member.id)).orderBy(asc(contacts.lastName), asc(contacts.firstName)),
      db.select({ contactId: groupMembers.contactId }).from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId)).where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, member.id))),
    ]);
    return <PageContainer><PageHeader eyebrow="Group details" title={ownedGroup.name} icon={UsersRound} description="Edit the group and choose which personal contacts belong in it." /><div className="mx-auto max-w-3xl"><GroupEditor group={ownedGroup} contacts={allContacts} selectedIds={memberships.map((entry) => entry.contactId)} /></div></PageContainer>;
  }
  const [shared] = await db.select({ group: groups, permission: groupShares.permission }).from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId))
    .where(and(eq(groupShares.groupId, groupId), eq(groupShares.recipientId, member.id), eq(groups.ownerId, groupShares.ownerId))).limit(1);
  if (!shared) notFound();
  const groupContacts = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, jobTitle: contacts.jobTitle })
    .from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId))
    .where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, shared.group.ownerId))).orderBy(asc(contacts.lastName), asc(contacts.firstName));
  if (shared.permission === "editor") {
    const selectedIds = groupContacts.map((contact) => contact.id);
    return <PageContainer><PageHeader eyebrow="Shared group · editor access" title={shared.group.name} icon={UsersRound} description={shared.group.description || "A group shared with you."} actions={<Badge variant="amber">Editor access</Badge>} /><div className="mx-auto max-w-3xl"><GroupEditor group={shared.group} contacts={groupContacts} selectedIds={selectedIds} canDelete={false} sharedMode /></div></PageContainer>;
  }
  return <PageContainer><PageHeader eyebrow="Shared group" title={shared.group.name} icon={UsersRound} description={shared.group.description || "A group shared with you."} actions={<Badge variant="blue">Viewer access</Badge>} /><Card className="overflow-hidden"><div className="border-b border-[var(--border)] px-5 py-4"><h2 className="text-sm font-semibold">People in this group</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Shared details remain owned by the original member.</p></div>{groupContacts.length ? <div className="divide-y divide-[var(--border)]">{groupContacts.map((contact) => <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-[var(--surface-subtle)]"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</strong><small className="text-[10px] text-[var(--muted)]">{contact.jobTitle || "Contact"}</small></span><ContactRound size={14} className="text-[var(--muted)]" /><ArrowUpRight size={15} className="text-[var(--muted)]" /></Link>)}</div> : <div className="p-8 text-center text-xs text-[var(--muted)]">This group is empty.</div>}</Card></PageContainer>;
}
