import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { Share2 } from "lucide-react";
import { db } from "@/db";
import { contactShares, contacts, groupShares, groups, users } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { SharedRelationshipList } from "@/components/member/shared-relationships";
import { SharedTabs } from "@/components/member/shared-tabs";

export default async function SharedWithMePage() {
  const member = await requireMember();
  const [contactRows, groupRows] = await Promise.all([
    db.select({ id: contactShares.id, resourceId: contacts.id, displayName: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName, permission: contactShares.permission, expiresAt: contactShares.expiresAt, memberName: users.name, memberEmail: users.email })
      .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId)).innerJoin(users, eq(users.id, contactShares.ownerId)).where(and(eq(contactShares.recipientId, member.id), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, new Date())))).orderBy(desc(contactShares.createdAt)),
    db.select({ id: groupShares.id, resourceId: groups.id, name: groups.name, permission: groupShares.permission, expiresAt: groupShares.expiresAt, memberName: users.name, memberEmail: users.email })
      .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId)).innerJoin(users, eq(users.id, groupShares.ownerId)).where(and(eq(groupShares.recipientId, member.id), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, new Date())))).orderBy(desc(groupShares.createdAt)),
  ]);
  const relationships = [
    ...contactRows.map((row) => ({ id: row.id, resourceId: row.resourceId, resourceName: row.displayName || [row.firstName, row.lastName].filter(Boolean).join(" "), permission: row.permission, expiresAt: row.expiresAt, memberName: row.memberName, memberEmail: row.memberEmail, type: "contact" as const })),
    ...groupRows.map((row) => ({ id: row.id, resourceId: row.resourceId, resourceName: row.name, permission: row.permission, expiresAt: row.expiresAt, memberName: row.memberName, memberEmail: row.memberEmail, type: "group" as const })),
  ];
  return <PageContainer><PageHeader eyebrow="Collaboration" title="Shared with me" icon={Share2} actions={<SharedTabs active="with-me" />} description="Contacts and groups other members have explicitly shared with you." /><SharedRelationshipList relationships={relationships} direction="incoming" /></PageContainer>;
}
