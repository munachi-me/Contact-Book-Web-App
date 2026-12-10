import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs, userPreferences, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { preferencesInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const [member] = await db.select({ id: users.id, timezone: users.timezone, status: users.status })
      .from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, memberId)).limit(1);
    return NextResponse.json({ member, preferences: preferences ?? null });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const input = preferencesInputSchema.parse(await request.json());
    const [member] = await db.select({ id: users.id }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const [preferences] = await db.insert(userPreferences).values({ userId: memberId, ...input, updatedAt: new Date() })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { ...input, updatedAt: new Date() } }).returning();
    if (input.timezone) await db.update(users).set({ timezone: input.timezone, updatedAt: new Date() }).where(eq(users.id, memberId));
    await db.insert(adminAuditLogs).values({ adminUsername: access.admin.username, action: "member.preferences_updated", resourceType: "member_settings", resourceId: memberId, affectedMemberId: memberId, metadata: { changedFields: Object.keys(input) } });
    return NextResponse.json({ preferences });
  } catch (error) {
    return toApiError(error);
  }
}
