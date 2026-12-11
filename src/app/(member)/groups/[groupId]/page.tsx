import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ChevronRight, ContactRound } from "lucide-react";
import { db } from "@/db";
import { contacts, groupMembers, groupShares, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { GroupEditor } from "@/components/member/group-forms";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const member = await requireMember();
  const { groupId } = await params;
  const [ownedGroup] = await db.select().from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, member.id))).limit(1);

  if (ownedGroup) {
    const [allContacts, memberships] = await Promise.all([
      db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName }).from(contacts).where(eq(contacts.ownerId, member.id)).orderBy(asc(contacts.lastName), asc(contacts.firstName)),
      db.select({ contactId: groupMembers.contactId }).from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId)).where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, member.id))),
    ]);
    return (
      <PageContainer>
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Link href="/groups" className="hover:text-ink">Groups</Link><ChevronRight size={12} /><span className="truncate font-medium text-ink-soft">{ownedGroup.name}</span>
        </nav>
        <PageHeader eyebrow="Group details" title={ownedGroup.name} description="Edit the group and choose which personal contacts belong in it." actions={<Badge variant="neutral">{memberships.length} contact{memberships.length === 1 ? "" : "s"}</Badge>} />
        <div className="mx-auto max-w-3xl"><GroupEditor group={ownedGroup} contacts={allContacts} selectedIds={memberships.map((entry) => entry.contactId)} /></div>
      </PageContainer>
    );
  }

  const [shared] = await db.select({ group: groups, permission: groupShares.permission }).from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId))
    .where(and(eq(groupShares.groupId, groupId), eq(groupShares.recipientId, member.id), eq(groups.ownerId, groupShares.ownerId))).limit(1);
  if (!shared) notFound();

  const groupContacts = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, jobTitle: contacts.jobTitle })
    .from(groupMembers).innerJoin(contacts, eq(contacts.id, groupMembers.contactId))
    .where(and(eq(groupMembers.groupId, groupId), eq(contacts.ownerId, shared.group.ownerId))).orderBy(asc(contacts.lastName), asc(contacts.firstName));

  if (shared.permission === "editor") {
    return (
      <PageContainer>
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Link href="/shared/with-me" className="hover:text-ink">Shared with me</Link><ChevronRight size={12} /><span className="truncate font-medium text-ink-soft">{shared.group.name}</span>
        </nav>
        <PageHeader eyebrow="Shared group · editor access" title={shared.group.name} description={shared.group.description || "A group shared with you."} actions={<Badge variant="warning">Editor access</Badge>} />
        <div className="mx-auto max-w-3xl"><GroupEditor group={shared.group} contacts={groupContacts} selectedIds={groupContacts.map((contact) => contact.id)} canDelete={false} sharedMode /></div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Link href="/shared/with-me" className="hover:text-ink">Shared with me</Link><ChevronRight size={12} /><span className="truncate font-medium text-ink-soft">{shared.group.name}</span>
      </nav>
      <PageHeader eyebrow="Shared group" title={shared.group.name} description={shared.group.description || "A group shared with you."} actions={<Badge variant="brand">Viewer access</Badge>} />
      <Card className="mx-auto max-w-3xl overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-[13px] font-semibold text-ink">People in this group</h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">Shared details remain owned by the original member.</p>
        </div>
        {groupContacts.length ? (
          <div className="divide-y divide-line">
            {groupContacts.map((contact) => {
              const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
              return (
                <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-surface-2/60">
                  <Avatar name={name} size="sm" />
                  <span className="min-w-0 flex-1"><strong className="block truncate text-[12px] font-medium text-ink">{name}</strong><small className="text-[10.5px] text-ink-muted">{contact.jobTitle || "Contact"}</small></span>
                  <ContactRound size={13} className="text-ink-muted" />
                  <ChevronRight size={13} className="text-ink-muted" />
                </Link>
              );
            })}
          </div>
        ) : <div className="p-8 text-center text-[11.5px] text-ink-muted">This group is empty.</div>}
      </Card>
    </PageContainer>
  );
}
