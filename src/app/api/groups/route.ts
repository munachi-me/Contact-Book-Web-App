import { and, count, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contacts, groupMembers, groups } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { groupInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertQuotaForPlan, lockMemberPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const result = await db.select({
      id: groups.id, name: groups.name, description: groups.description, color: groups.color,
      icon: groups.icon, createdAt: groups.createdAt, updatedAt: groups.updatedAt,
      contactCount: count(groupMembers.contactId),
    }).from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id))
      .where(eq(groups.ownerId, access.member.id)).groupBy(groups.id).orderBy(groups.name);
    return NextResponse.json({ groups: result });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = groupInputSchema.parse(await request.json());
    const contactIds = [...new Set(input.contactIds)];
    if (contactIds.length) {
      const owned = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.ownerId, access.member.id), sql`${contacts.id} = any(${contactIds}::uuid[])`));
      if (owned.length !== contactIds.length) return apiError("One or more contacts are not owned by you.", 422);
    }
    const [group] = await db.transaction(async (tx) => {
      const plan = await lockMemberPlan(tx, access.member!.id);
      assertPlanFeature(plan, "groupManagement");
      await assertQuotaForPlan(tx, access.member!.id, plan, "groups", 1);
      const [created] = await tx.insert(groups).values({ ownerId: access.member!.id, name: input.name, description: input.description, color: input.color, icon: input.icon }).returning();
      if (!created) throw new Error("Group insert did not return a row");
      if (contactIds.length) await tx.insert(groupMembers).values(contactIds.map((contactId) => ({ groupId: created.id, contactId })));
      return [created];
    });
    await db.insert(activityLogs).values({ userId: access.member.id, action: "group.created", resourceType: "group", resourceId: group.id });
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
