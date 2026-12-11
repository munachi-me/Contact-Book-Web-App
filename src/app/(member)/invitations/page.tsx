import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { ArrowLeftRight } from "lucide-react";
import { db } from "@/db";
import { contacts, groups, shareInvitations, users } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { InvitationList, type InvitationRow } from "@/components/member/invitation-list";
import { UsageMeter } from "@/components/subscriptions/usage-components";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export default async function InvitationsPage() {
  const member = await requireMember();
  const [usage, plan] = await Promise.all([getMemberUsage(member.id), getPlanDefinition(member.subscriptionPlan)]);
  const [incomingRows, outgoingRows] = await Promise.all([
    db.select({ invitation: shareInvitations, ownerName: users.name }).from(shareInvitations).leftJoin(users, eq(users.id, shareInvitations.ownerId))
      .where(and(eq(shareInvitations.status, "pending"), sql`lower(${shareInvitations.recipientEmail}) = ${member.email.toLowerCase()}`, or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, new Date())))).orderBy(shareInvitations.createdAt),
    db.select({ invitation: shareInvitations }).from(shareInvitations).where(and(eq(shareInvitations.ownerId, member.id), eq(shareInvitations.status, "pending"), or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, new Date())))).orderBy(shareInvitations.createdAt),
  ]);
  async function resourceName(row: typeof incomingRows[number] | typeof outgoingRows[number]) {
    const invitation = row.invitation;
    if (invitation.resourceType === "contact") {
      const [contact] = await db.select({ displayName: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName }).from(contacts).where(and(eq(contacts.id, invitation.resourceId), eq(contacts.ownerId, invitation.ownerId))).limit(1);
      return contact?.displayName || [contact?.firstName, contact?.lastName].filter(Boolean).join(" ") || "Unavailable contact";
    }
    const [group] = await db.select({ name: groups.name }).from(groups).where(and(eq(groups.id, invitation.resourceId), eq(groups.ownerId, invitation.ownerId))).limit(1);
    return group?.name || "Unavailable group";
  }
  const incoming: InvitationRow[] = await Promise.all(incomingRows.map(async (row) => ({ ...row.invitation, ownerName: row.ownerName, resourceName: await resourceName(row) })));
  const outgoing: InvitationRow[] = await Promise.all(outgoingRows.map(async (row) => ({ ...row.invitation, ownerName: member.name, resourceName: await resourceName(row) })));
  return <PageContainer><PageHeader eyebrow="Collaboration" title="Invitations" icon={ArrowLeftRight} description="Accept sharing invitations or keep track of the ones you sent." /><div className="mb-4 max-w-sm"><UsageMeter label="Pending invitations" value={usage.pendingInvitations} limit={plan.limits.pendingInvitations} caption={`${plan.name} plan limit. Accepting or declining frees capacity.`} /></div><InvitationList incoming={incoming} outgoing={outgoing} /></PageContainer>;
}
