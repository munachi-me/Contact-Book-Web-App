import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, companies, contacts } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { companyInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { companyId } = await params;
    const [company] = await db.select().from(companies).where(and(eq(companies.id, companyId), eq(companies.ownerId, access.member.id))).limit(1);
    if (!company) return apiError("Company not found.", 404);
    const associatedContacts = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, jobTitle: contacts.jobTitle })
      .from(contacts).where(and(eq(contacts.companyId, companyId), eq(contacts.ownerId, access.member.id)));
    return NextResponse.json({ company, contacts: associatedContacts });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { companyId } = await params;
    const input = companyInputSchema.parse(await request.json());
    const [company] = await db.update(companies).set({ ...input, updatedAt: new Date() })
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, access.member.id))).returning();
    if (!company) return apiError("Company not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "company.updated", resourceType: "company", resourceId: company.id });
    return NextResponse.json({ company });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { companyId } = await params;
    const [company] = await db.delete(companies).where(and(eq(companies.id, companyId), eq(companies.ownerId, access.member.id))).returning({ id: companies.id });
    if (!company) return apiError("Company not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "company.deleted", resourceType: "company", resourceId: companyId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
