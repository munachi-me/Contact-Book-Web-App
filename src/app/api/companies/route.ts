import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, companies, contacts } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { companyInputSchema, paginationSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertQuotaForPlan, lockUserPlan } from "@/lib/subscriptions/quota";
import { assertPlanFeature } from "@/lib/subscriptions/plan-service";

export async function GET(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const search = query.get("q")?.trim();
    const where = and(eq(companies.ownerId, access.user.id), search ? or(ilike(companies.name, `%${search}%`), ilike(companies.industry, `%${search}%`)) : undefined);
    const [total] = await db.select({ value: count() }).from(companies).where(where);
    const rows = await db.select({
      id: companies.id, name: companies.name, industry: companies.industry, website: companies.website,
      city: companies.city, country: companies.country, createdAt: companies.createdAt,
      contactCount: count(contacts.id),
    }).from(companies).leftJoin(contacts, and(eq(contacts.companyId, companies.id), eq(contacts.ownerId, access.user.id)))
      .where(where).groupBy(companies.id).orderBy(asc(companies.name)).limit(pageSize).offset((page - 1) * pageSize);
    return NextResponse.json({ companies: rows, total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = companyInputSchema.parse(await request.json());
    const [company] = await db.transaction(async (tx) => {
      const plan = await lockUserPlan(tx, access.user!.id);
      assertPlanFeature(plan, "companyManagement");
      await assertQuotaForPlan(tx, access.user!.id, plan, "companies", 1);
      return tx.insert(companies).values({ ownerId: access.user!.id, ...input }).returning();
    });
    if (company) await db.insert(activityLogs).values({ userId: access.user.id, action: "company.created", resourceType: "company", resourceId: company.id });
    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
