import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { contactShares, contacts, groupShares, groups, shareInvitations, users } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const memberId = access.member.id;
    const [contactOutgoing, contactIncoming, groupOutgoing, groupIncoming, invitations] = await Promise.all([
      db.select({ id: contactShares.id, contactId: contacts.id, name: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName, permission: contactShares.permission, createdAt: contactShares.createdAt, memberName: users.name, memberEmail: users.email })
        .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId)).innerJoin(users, eq(users.id, contactShares.recipientId)).where(eq(contactShares.ownerId, memberId)).orderBy(desc(contactShares.createdAt)),
      db.select({ id: contactShares.id, contactId: contacts.id, name: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName, permission: contactShares.permission, createdAt: contactShares.createdAt, memberName: users.name, memberEmail: users.email })
        .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId)).innerJoin(users, eq(users.id, contactShares.ownerId)).where(eq(contactShares.recipientId, memberId)).orderBy(desc(contactShares.createdAt)),
      db.select({ id: groupShares.id, groupId: groups.id, name: groups.name, permission: groupShares.permission, createdAt: groupShares.createdAt, memberName: users.name, memberEmail: users.email })
        .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId)).innerJoin(users, eq(users.id, groupShares.recipientId)).where(eq(groupShares.ownerId, memberId)).orderBy(desc(groupShares.createdAt)),
      db.select({ id: groupShares.id, groupId: groups.id, name: groups.name, permission: groupShares.permission, createdAt: groupShares.createdAt, memberName: users.name, memberEmail: users.email })
        .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId)).innerJoin(users, eq(users.id, groupShares.ownerId)).where(eq(groupShares.recipientId, memberId)).orderBy(desc(groupShares.createdAt)),
      db.select({ id: shareInvitations.id, resourceType: shareInvitations.resourceType, resourceId: shareInvitations.resourceId, recipientEmail: shareInvitations.recipientEmail, permission: shareInvitations.permission, createdAt: shareInvitations.createdAt, status: shareInvitations.status })
        .from(shareInvitations).where(and(eq(shareInvitations.ownerId, memberId), eq(shareInvitations.status, "pending"))).orderBy(desc(shareInvitations.createdAt)),
    ]);
    return NextResponse.json({ contactOutgoing, contactIncoming, groupOutgoing, groupIncoming, invitations });
  } catch (error) {
    return toApiError(error);
  }
}
