import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { Send } from "lucide-react";
import { db } from "@/db";
import { contactShares, contacts, groupShares, groups, users } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { SharedRelationshipList } from "@/components/member/shared-relationships";
import { SharedTabs } from "@/components/member/shared-tabs";
import { UsageMeter } from "@/components/subscriptions/usage-components";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export default async function SharedByMePage() {
  const member = await requireMember();
  const [usage, plan] = await Promise.all([getMemberUsage(member.id), getPlanDefinition(member.subscriptionPlan)]);
  const [contactRows, groupRows] = await Promise.all([
    db.select({ id: contactShares.id, resourceId: contacts.id, displayName: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName, permission: contactShares.permission, expiresAt: contactShares.expiresAt, memberName: users.name, memberEmail: users.email })
      .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId)).innerJoin(users, eq(users.id, contactShares.recipientId)).where(and(eq(contactShares.ownerId, member.id), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, new Date())))).orderBy(desc(contactShares.createdAt)),
    db.select({ id: groupShares.id, resourceId: groups.id, name: groups.name, permission: groupShares.permission, expiresAt: groupShares.expiresAt, memberName: users.name, memberEmail: users.email })
      .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId)).innerJoin(users, eq(users.id, groupShares.recipientId)).where(and(eq(groupShares.ownerId, member.id), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, new Date())))).orderBy(desc(groupShares.createdAt)),
  ]);
  const relationships = [
    ...contactRows.map((row) => ({ id: row.id, resourceId: row.resourceId, resourceName: row.displayName || [row.firstName, row.lastName].filter(Boolean).join(" "), permission: row.permission, expiresAt: row.expiresAt, memberName: row.memberName, memberEmail: row.memberEmail, type: "contact" as const })),
    ...groupRows.map((row) => ({ id: row.id, resourceId: row.resourceId, resourceName: row.name, permission: row.permission, expiresAt: row.expiresAt, memberName: row.memberName, memberEmail: row.memberEmail, type: "group" as const })),
  ];
  return <PageContainer><PageHeader eyebrow="Collaboration" title="Shared by me" icon={Send} actions={<SharedTabs active="by-me" />} description="Change access levels or revoke a relationship at any time." /><div className="mb-4 max-w-sm"><UsageMeter label="Active sharing relationships" value={usage.activeSharingRelationships} limit={plan.limits.activeSharingRelationships} caption={`${plan.name} plan limit. Revoking access frees capacity.`} /></div><SharedRelationshipList relationships={relationships} direction="outgoing" /></PageContainer>;
}
