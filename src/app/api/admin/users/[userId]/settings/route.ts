import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs, userPreferences, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { preferencesInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id, timezone: users.timezone, status: users.status })
      .from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
    return NextResponse.json({ user, preferences: preferences ?? null });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const input = preferencesInputSchema.parse(await request.json());
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const [preferences] = await db.insert(userPreferences).values({ userId: userId, ...input, updatedAt: new Date() })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { ...input, updatedAt: new Date() } }).returning();
    if (input.timezone) await db.update(users).set({ timezone: input.timezone, updatedAt: new Date() }).where(eq(users.id, userId));
    await db.insert(adminAuditLogs).values({ adminUsername: access.admin.username, action: "user.preferences_updated", resourceType: "user_settings", resourceId: userId, affectedUserId: userId, metadata: { changedFields: Object.keys(input) } });
    return NextResponse.json({ preferences });
  } catch (error) {
    return toApiError(error);
  }
}
