import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contacts, groups, shareInvitations, users } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { invitationInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";

export async function GET(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const direction = request.nextUrl.searchParams.get("direction") === "outgoing" ? "outgoing" : "incoming";
    const invitations = direction === "incoming"
      ? await db.select({ invitation: shareInvitations, ownerName: users.name })
        .from(shareInvitations).leftJoin(users, eq(users.id, shareInvitations.ownerId))
        .where(and(eq(shareInvitations.status, "pending"), sql`lower(${shareInvitations.recipientEmail}) = ${access.member.email.toLowerCase()}`, or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, new Date()))))
        .orderBy(shareInvitations.createdAt)
      : await db.select({ invitation: shareInvitations })
        .from(shareInvitations)
        .where(and(eq(shareInvitations.ownerId, access.member.id), eq(shareInvitations.status, "pending"), or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, new Date()))))
        .orderBy(shareInvitations.createdAt);
    const enriched = await Promise.all(invitations.map(async (row) => {
      const invitation = row.invitation;
      const [resource] = invitation.resourceType === "contact"
        ? await db.select({ name: contacts.displayName, firstName: contacts.firstName, lastName: contacts.lastName }).from(contacts).where(and(eq(contacts.id, invitation.resourceId), eq(contacts.ownerId, invitation.ownerId))).limit(1)
        : await db.select({ name: groups.name, firstName: sql<string>`null`, lastName: sql<string>`null` }).from(groups).where(and(eq(groups.id, invitation.resourceId), eq(groups.ownerId, invitation.ownerId))).limit(1);
      return { ...invitation, ownerName: "ownerName" in row ? row.ownerName : undefined, resourceName: resource?.name || [resource?.firstName, resource?.lastName].filter(Boolean).join(" ") || "Unavailable resource" };
    }));
    return NextResponse.json({ invitations: enriched });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = invitationInputSchema.parse(await request.json());
    if (input.expiresAt && new Date(input.expiresAt) <= new Date()) return apiError("Access expiry must be in the future.", 422);
    const email = input.email.toLowerCase();
    const [recipient] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
    if (recipient?.id === access.member.id) return apiError("You cannot share a resource with yourself.", 422);

    let ownedResource: { id: string } | undefined;
    if (input.resourceType === "contact") {
      [ownedResource] = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, input.resourceId), eq(contacts.ownerId, access.member.id))).limit(1);
    } else {
      [ownedResource] = await db.select({ id: groups.id }).from(groups).where(and(eq(groups.id, input.resourceId), eq(groups.ownerId, access.member.id))).limit(1);
    }
    if (!ownedResource) return apiError("You can only share resources you own.", 404);

    const outcome = await db.transaction(async (tx) => {
      const plan = await lockMemberPlan(tx, access.member!.id);
      assertPlanFeature(plan, "sharing");
      const [existing] = await tx.select().from(shareInvitations).where(and(
        eq(shareInvitations.ownerId, access.member!.id),
        eq(shareInvitations.resourceType, input.resourceType),
        eq(shareInvitations.resourceId, input.resourceId),
        eq(shareInvitations.recipientEmail, email),
        eq(shareInvitations.status, "pending"),
        or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, new Date())),
      )).limit(1);
      if (existing) return { invitation: existing, created: false };

      await assertQuotaForPlan(tx, access.member!.id, plan, "pendingInvitations", 1);
      const [invitation] = await tx.insert(shareInvitations).values({
        ownerId: access.member!.id,
        recipientEmail: email,
        recipientId: recipient?.id ?? null,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        permission: input.permission,
        expiresAt: input.expiresAt ?? null,
      }).returning();
      if (!invitation) throw new Error("Invitation insert did not return a row.");
      return { invitation, created: true };
    });
    if (!outcome.created) return NextResponse.json({ invitation: outcome.invitation }, { status: 200 });
    await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.invitation_created", resourceType: input.resourceType, resourceId: input.resourceId, metadata: { permission: input.permission } });
    return NextResponse.json({ invitation: outcome.invitation }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
