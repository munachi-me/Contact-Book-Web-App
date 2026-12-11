import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, contacts, memberSessions, userPreferences, users } from "@/db/schema";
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

type RouteContext = { params: Promise<{ memberId: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const [member] = await db.select({
      id: users.id, name: users.name, email: users.email, status: users.status, subscriptionPlan: users.subscriptionPlan,
      createdAt: users.createdAt, updatedAt: users.updatedAt, lastActiveAt: users.lastActiveAt,
      timezone: users.timezone, requiresCredentialSetup: users.requiresCredentialSetup,
    }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, memberId)).limit(1);
    return NextResponse.json({ member, preferences: preferences ?? null });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const input = updateSchema.parse(await request.json());
    if (!Object.keys(input).length) return apiError("No Contact Book member settings were provided.", 422);
    const [existing] = await db.select({ status: users.status }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!existing) return apiError("Member not found.", 404);
    const nextStatus = input.status ?? existing.status;
    const statusChanged = existing.status !== nextStatus;
    const [member] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        ...(input.timezone ? { timezone: input.timezone } : {}),
        status: nextStatus,
        ...(statusChanged ? { sessionVersion: sql`${users.sessionVersion} + 1` } : {}),
        updatedAt: new Date(),
      }).where(eq(users.id, memberId)).returning({
        id: users.id, name: users.name, email: users.email, status: users.status,
        timezone: users.timezone, requiresCredentialSetup: users.requiresCredentialSetup,
      });
      if (statusChanged) await tx.delete(memberSessions).where(eq(memberSessions.userId, memberId));
      if (input.timezone) {
        await tx.insert(userPreferences).values({ userId: memberId, timezone: input.timezone }).onConflictDoUpdate({
          target: userPreferences.userId,
          set: { timezone: input.timezone, updatedAt: new Date() },
        });
      }
      return [updated];
    });
    await recordAdminAction({
      adminUsername: access.admin.username,
      action: statusChanged ? `member.${nextStatus}` : "member.settings_updated",
      resourceType: "member",
      resourceId: memberId,
      affectedMemberId: memberId,
      metadata: { changedFields: Object.keys(input), credentialsUnchanged: true },
    });
    return NextResponse.json({ member, sessionPolicy: "Status changes invalidate active member sessions. Suspended members cannot sign in or use existing sessions." });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    deleteSchema.parse(await request.json());
    const [member] = await db.select({ id: users.id, email: users.email, avatarKey: users.avatarKey })
      .from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const imageRows = await db.select({ id: contacts.id, imageKey: contacts.imageKey })
      .from(contacts).where(eq(contacts.ownerId, memberId));

    await db.transaction(async (tx) => {
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "member.deleted",
        resourceType: "member",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: { email: member.email },
      });
      await tx.delete(users).where(eq(users.id, memberId));
    });

    await deleteImageObjects([
      { key: member.avatarKey, expectedPrefix: profileImagePrefix(memberId) },
      ...imageRows.map((image) => ({ key: image.imageKey, expectedPrefix: contactImagePrefix(image.id) })),
    ]);
    return NextResponse.json({
      success: true,
      message: "Member profile, credentials, sessions, and owned data were deleted.",
    });
  } catch (error) {
    return toApiError(error);
  }
}
