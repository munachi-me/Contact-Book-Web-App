import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { apiError, toApiError } from "@/lib/http";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reset-to-free") }),
  z.object({
    action: z.literal("assign-plan"),
    planId: z.enum(["free", "plus", "pro"]),
    reason: z.string().trim().min(3).max(240),
    override: z.literal(true),
  }),
]);

type RouteContext = { params: Promise<{ memberId: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const input = schema.parse(await request.json());
    const targetPlan = input.action === "assign-plan" ? input.planId : "free";
    const definition = await getPlanDefinition(targetPlan);
    if (input.action === "assign-plan" && (!definition.isActive || !definition.assignable)) {
      return apiError("That plan is not available for assignment.", 422);
    }
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx.select({ plan: users.subscriptionPlan }).from(users)
        .where(eq(users.id, memberId)).for("update").limit(1);
      if (!existing) return null;
      if (existing.plan === targetPlan) return { plan: targetPlan, changed: false };
      const [updated] = await tx.update(users).set({ subscriptionPlan: targetPlan, updatedAt: new Date() })
        .where(eq(users.id, memberId)).returning({ plan: users.subscriptionPlan });
      if (!updated) throw new Error("Member plan update did not return a row.");
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: input.action === "assign-plan" ? "member.plan_override" : "member.subscription_reset_to_free",
        resourceType: "member_subscription",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: {
          previousPlan: existing.plan,
          nextPlan: targetPlan,
          ...(input.action === "assign-plan" ? { reason: input.reason, override: true, planName: definition.name } : {}),
        },
      });
      return { plan: updated.plan, changed: true };
    });
    if (!result) return apiError("Member not found.", 404);
    return NextResponse.json({ subscriptionPlan: result.plan, changed: result.changed, override: input.action === "assign-plan" });
  } catch (error) {
    return toApiError(error);
  }
}
