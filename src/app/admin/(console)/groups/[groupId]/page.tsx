import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, UsersRound } from "lucide-react";
import { db } from "@/db";
import { contacts, groupMembers, groups, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GroupEditor } from "@/components/member/group-forms";

export const metadata: Metadata = { title: "Manage group · Admin" };

export default async function AdminGroupDetailPage({ params }: { params: Promise<{ groupId: string }> }) {
  const admin = await requireAdminPage(); const { groupId } = await params;
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) notFound();
  const [[owner], contactOptions, members] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, group.ownerId)).limit(1),
    db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName }).from(contacts).where(eq(contacts.ownerId, group.ownerId)).orderBy(asc(contacts.lastName), asc(contacts.firstName)),
    db.select({ contactId: groupMembers.contactId }).from(groupMembers).where(eq(groupMembers.groupId, group.id)),
  ]);
  if (!owner) notFound();
  await recordAdminAction({ adminUsername: admin.username, action: "group.editor_viewed", resourceType: "group", resourceId: groupId, affectedMemberId: owner.id });
  return <PageContainer><div className="mb-4"><Button asChild size="sm" variant="ghost"><Link href={`/admin/members/${owner.id}?section=groups`}><ArrowLeft size={14} /> Back to {owner.name}</Link></Button></div><PageHeader eyebrow={`Owner · ${owner.name} · audited admin access`} title={group.name} icon={UsersRound} description="Edit group details and membership. The owner’s contacts remain independently owned." /><Card className="mb-5 p-4"><p className="text-xs"><span className="text-[var(--muted)]">Member owner:</span> <Link className="font-semibold text-[var(--accent)]" href={`/admin/members/${owner.id}?section=groups`}>{owner.name}</Link> <span className="text-[var(--muted)]">· {owner.email}</span></p></Card><GroupEditor group={group} contacts={contactOptions} selectedIds={members.map((row) => row.contactId)} adminMode /></PageContainer>;
}
