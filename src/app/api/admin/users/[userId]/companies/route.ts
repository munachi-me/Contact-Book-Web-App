import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { companies, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { companyInputSchema } from "@/lib/validation";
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
    const rows = await db.select().from(companies).where(eq(companies.ownerId, userId)).orderBy(companies.name);
    return NextResponse.json({ companies: rows });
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
    const input = companyInputSchema.parse(await request.json());
    const [company] = await db.transaction(async (tx) => {
      const plan = await lockUserPlan(tx, userId);
      assertPlanFeature(plan, "companyManagement");
      await assertQuotaForPlan(tx, userId, plan, "companies", 1);
      return tx.insert(companies).values({ ownerId: userId, ...input }).returning();
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "company.created_for_user", resourceType: "company", resourceId: company?.id, affectedUserId: userId });
    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
