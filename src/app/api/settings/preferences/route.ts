import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, userPreferences, users } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { preferencesInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, access.user.id)).limit(1);
    return NextResponse.json({ preferences: preferences ?? { theme: "system", timezone: access.user.timezone, birthdayReminderDays: [0, 1, 3, 7], inAppNotifications: true } });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = preferencesInputSchema.parse(await request.json());
    const [preferences] = await db.insert(userPreferences).values({ userId: access.user.id, ...input, updatedAt: new Date() })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { ...input, updatedAt: new Date() } }).returning();
    if (input.timezone) await db.update(users).set({ timezone: input.timezone, updatedAt: new Date() }).where(eq(users.id, access.user.id));
    await db.insert(activityLogs).values({ userId: access.user.id, action: "settings.preferences_updated", resourceType: "user", resourceId: access.user.id });
    return NextResponse.json({ preferences });
  } catch (error) {
    return toApiError(error);
  }
}
