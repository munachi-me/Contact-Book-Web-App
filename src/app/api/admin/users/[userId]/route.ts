import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, contacts, userSessions, userPreferences, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { apiError, toApiError } from "@/lib/http";
import { timezoneSchema } from "@/lib/validation";
import { contactImagePrefix, deleteImageObjects, profileImagePrefix } from "@/lib/storage/images";

const updateSchema = z.object({
  status: z.enum(["active", "suspended"]).optional(),
  timezone: timezoneSchema.optional(),
});
const deleteSchema = z.object({ confirmation: z.literal("DELETE") });

type RouteContext = { params: Promise<{ userId: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({
      id: users.id, name: users.name, email: users.email, status: users.status, subscriptionPlan: users.subscriptionPlan,
      createdAt: users.createdAt, updatedAt: users.updatedAt, lastActiveAt: users.lastActiveAt,
      timezone: users.timezone, requiresCredentialSetup: users.requiresCredentialSetup,
    }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
    return NextResponse.json({ user, preferences: preferences ?? null });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const input = updateSchema.parse(await request.json());
    if (!Object.keys(input).length) return apiError("No Contact Book user settings were provided.", 422);
    const [existing] = await db.select({ status: users.status }).from(users).where(eq(users.id, userId)).limit(1);
    if (!existing) return apiError("User not found.", 404);
    const nextStatus = input.status ?? existing.status;
    const statusChanged = existing.status !== nextStatus;
    const [user] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        ...(input.timezone ? { timezone: input.timezone } : {}),
        status: nextStatus,
        ...(statusChanged ? { sessionVersion: sql`${users.sessionVersion} + 1` } : {}),
        updatedAt: new Date(),
      }).where(eq(users.id, userId)).returning({
        id: users.id, name: users.name, email: users.email, status: users.status,
        timezone: users.timezone, requiresCredentialSetup: users.requiresCredentialSetup,
      });
      if (statusChanged) await tx.delete(userSessions).where(eq(userSessions.userId, userId));
      if (input.timezone) {
        await tx.insert(userPreferences).values({ userId: userId, timezone: input.timezone }).onConflictDoUpdate({
          target: userPreferences.userId,
          set: { timezone: input.timezone, updatedAt: new Date() },
        });
      }
      return [updated];
    });
    await recordAdminAction({
      adminUsername: access.admin.username,
      action: statusChanged ? `user.${nextStatus}` : "user.settings_updated",
      resourceType: "user",
      resourceId: userId,
      affectedUserId: userId,
      metadata: { changedFields: Object.keys(input), credentialsUnchanged: true },
    });
    return NextResponse.json({ user, sessionPolicy: "Status changes invalidate active user sessions. Suspended users cannot sign in or use existing sessions." });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    deleteSchema.parse(await request.json());
    const [user] = await db.select({ id: users.id, email: users.email, avatarKey: users.avatarKey })
      .from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const imageRows = await db.select({ id: contacts.id, imageKey: contacts.imageKey })
      .from(contacts).where(eq(contacts.ownerId, userId));

    await db.transaction(async (tx) => {
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "user.deleted",
        resourceType: "user",
        resourceId: userId,
        affectedUserId: userId,
        metadata: { email: user.email },
      });
      await tx.delete(users).where(eq(users.id, userId));
    });

    await deleteImageObjects([
      { key: user.avatarKey, expectedPrefix: profileImagePrefix(userId) },
      ...imageRows.map((image) => ({ key: image.imageKey, expectedPrefix: contactImagePrefix(image.id) })),
    ]);
    return NextResponse.json({
      success: true,
      message: "User profile, credentials, sessions, and owned data were deleted.",
    });
  } catch (error) {
    return toApiError(error);
  }
}
