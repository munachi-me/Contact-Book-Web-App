import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { companies, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { companyInputSchema } from "@/lib/validation";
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
    const rows = await db.select().from(companies).where(eq(companies.ownerId, memberId)).orderBy(companies.name);
    return NextResponse.json({ companies: rows });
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
    const input = companyInputSchema.parse(await request.json());
    const [company] = await db.transaction(async (tx) => {
      const plan = await lockMemberPlan(tx, memberId);
      assertPlanFeature(plan, "companyManagement");
      await assertQuotaForPlan(tx, memberId, plan, "companies", 1);
      return tx.insert(companies).values({ ownerId: memberId, ...input }).returning();
    });
    await recordAdminAction({ adminUsername: access.admin.username, action: "company.created_for_member", resourceType: "company", resourceId: company?.id, affectedMemberId: memberId });
    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
