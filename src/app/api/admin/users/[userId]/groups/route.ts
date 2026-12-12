import { and, count, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, groups, groupMembers, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { groupInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertQuotaForPlan, lockUserPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const result = await db.select({ id: groups.id, name: groups.name, description: groups.description, color: groups.color, icon: groups.icon, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) })
      .from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, userId)).groupBy(groups.id);
    return NextResponse.json({ groups: result });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const input = groupInputSchema.parse(await request.json());
    const contactIds = [...new Set(input.contactIds)];
    if (contactIds.length) {
      const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, userId), inArray(contacts.id, contactIds)));
      if (owned.length !== contactIds.length) return apiError("One or more contacts do not belong to this user.", 422);
    }
    const [group] = await db.transaction(async (tx) => {
      const plan = await lockUserPlan(tx, userId);
      assertPlanFeature(plan, "groupManagement");
      await assertQuotaForPlan(tx, userId, plan, "groups", 1);
      const [created] = await tx.insert(groups).values({ ownerId: userId, name: input.name, description: input.description, color: input.color, icon: input.icon }).returning();
      if (!created) throw new Error("Group insert did not return a row");
      if (contactIds.length) await tx.insert(groupMembers).values(contactIds.map((contactId) => ({ groupId: created.id, contactId })));
      return [created];
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "group.created_for_user", resourceType: "group", resourceId: group.id, affectedUserId: userId });
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
