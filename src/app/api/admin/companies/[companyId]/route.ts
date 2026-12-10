import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { companyInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { companyId } = await params;
    const [existing] = await db.select({ ownerId: companies.ownerId }).from(companies).where(eq(companies.id, companyId)).limit(1);
    if (!existing) return apiError("Company not found.", 404);
    const input = companyInputSchema.parse(await request.json());
    const [company] = await db.update(companies).set({ ...input, updatedAt: new Date() }).where(eq(companies.id, companyId)).returning();
    await recordAdminAction({ adminUsername: access.admin.username, action: "company.updated", resourceType: "company", resourceId: companyId, affectedMemberId: existing.ownerId });
    return NextResponse.json({ company });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { companyId } = await params;
    const [company] = await db.delete(companies).where(eq(companies.id, companyId)).returning({ id: companies.id, ownerId: companies.ownerId });
    if (!company) return apiError("Company not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: "company.deleted", resourceType: "company", resourceId: companyId, affectedMemberId: company.ownerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
