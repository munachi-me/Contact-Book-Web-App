import { and, count, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, groups, groupMembers, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { groupInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const [member] = await db.select({ id: users.id }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const result = await db.select({ id: groups.id, name: groups.name, description: groups.description, color: groups.color, icon: groups.icon, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) })
      .from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, memberId)).groupBy(groups.id);
    return NextResponse.json({ groups: result });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const [member] = await db.select({ id: users.id }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const input = groupInputSchema.parse(await request.json());
    const contactIds = [...new Set(input.contactIds)];
    if (contactIds.length) {
      const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, memberId), inArray(contacts.id, contactIds)));
      if (owned.length !== contactIds.length) return apiError("One or more contacts do not belong to this member.", 422);
    }
    const [group] = await db.transaction(async (tx) => {
      const plan = await lockMemberPlan(tx, memberId);
      assertPlanFeature(plan, "groupManagement");
      await assertQuotaForPlan(tx, memberId, plan, "groups", 1);
      const [created] = await tx.insert(groups).values({ ownerId: memberId, name: input.name, description: input.description, color: input.color, icon: input.icon }).returning();
      if (!created) throw new Error("Group insert did not return a row");
      if (contactIds.length) await tx.insert(groupMembers).values(contactIds.map((contactId) => ({ groupId: created.id, contactId })));
      return [created];
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "group.created_for_member", resourceType: "group", resourceId: group.id, affectedMemberId: memberId });
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
