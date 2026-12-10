import { count, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contactShares, contacts, groupShares, groups, shareInvitations, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { paginationSchema } from "@/lib/validation";
import { toApiError } from "@/lib/http";

const owner = alias(users, "owner");
const recipient = alias(users, "recipient");

export async function GET(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { page, pageSize } = paginationSchema.parse({ page: request.nextUrl.searchParams.get("page") ?? 1, pageSize: request.nextUrl.searchParams.get("pageSize") ?? 25 });
    const [contactsShared, groupsShared, invitations, contactTotal, groupTotal, invitationTotal] = await Promise.all([
      db.select({ id: contactShares.id, contactId: contacts.id, contactName: contacts.displayName, ownerId: contactShares.ownerId, ownerName: owner.name, ownerEmail: owner.email, recipientId: contactShares.recipientId, recipientName: recipient.name, recipientEmail: recipient.email, permission: contactShares.permission, createdAt: contactShares.createdAt })
        .from(contactShares).innerJoin(contacts, eq(contacts.id, contactShares.contactId)).innerJoin(owner, eq(owner.id, contactShares.ownerId)).innerJoin(recipient, eq(recipient.id, contactShares.recipientId))
        .orderBy(desc(contactShares.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
      db.select({ id: groupShares.id, groupId: groups.id, groupName: groups.name, ownerId: groupShares.ownerId, ownerName: owner.name, ownerEmail: owner.email, recipientId: groupShares.recipientId, recipientName: recipient.name, recipientEmail: recipient.email, permission: groupShares.permission, createdAt: groupShares.createdAt })
        .from(groupShares).innerJoin(groups, eq(groups.id, groupShares.groupId)).innerJoin(owner, eq(owner.id, groupShares.ownerId)).innerJoin(recipient, eq(recipient.id, groupShares.recipientId))
        .orderBy(desc(groupShares.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
      db.select({ id: shareInvitations.id, ownerId: shareInvitations.ownerId, ownerEmail: owner.email, recipientEmail: shareInvitations.recipientEmail, resourceType: shareInvitations.resourceType, resourceId: shareInvitations.resourceId, permission: shareInvitations.permission, status: shareInvitations.status, createdAt: shareInvitations.createdAt })
        .from(shareInvitations).innerJoin(owner, eq(owner.id, shareInvitations.ownerId))
        .orderBy(desc(shareInvitations.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
      db.select({ value: count() }).from(contactShares),
      db.select({ value: count() }).from(groupShares),
      db.select({ value: count() }).from(shareInvitations),
    ]);
    await recordAdminAction({ adminUsername: access.admin.username, action: "sharing.admin_list_viewed", resourceType: "sharing", metadata: { page, pageSize, returned: contactsShared.length + groupsShared.length + invitations.length } });
    return NextResponse.json({ contacts: contactsShared, groups: groupsShared, invitations, totals: { contacts: Number(contactTotal[0]?.value ?? 0), groups: Number(groupTotal[0]?.value ?? 0), invitations: Number(invitationTotal[0]?.value ?? 0) }, page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}
