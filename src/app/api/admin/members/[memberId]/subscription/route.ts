import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { apiError, toApiError } from "@/lib/http";

const schema = z.object({ action: z.literal("reset-to-free") });

type RouteContext = { params: Promise<{ memberId: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    schema.parse(await request.json());
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx.select({ plan: users.subscriptionPlan }).from(users)
        .where(eq(users.id, memberId)).for("update").limit(1);
      if (!existing) return null;
      if (existing.plan === "free") return { plan: "free" as const, changed: false };
      const [updated] = await tx.update(users).set({ subscriptionPlan: "free", updatedAt: new Date() })
        .where(eq(users.id, memberId)).returning({ plan: users.subscriptionPlan });
      if (!updated) throw new Error("Member plan update did not return a row.");
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "member.subscription_reset_to_free",
        resourceType: "member_subscription",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: { previousPlan: existing.plan, nextPlan: "free" },
      });
      return { plan: updated.plan, changed: true };
    });
    if (!result) return apiError("Member not found.", 404);
    return NextResponse.json({ subscriptionPlan: result.plan, changed: result.changed });
  } catch (error) {
    return toApiError(error);
  }
}
