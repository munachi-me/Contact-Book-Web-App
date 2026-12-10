import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, contacts, deletedMemberAuthUsers, memberAuthIdentities, userPreferences, users } from "@/db/schema";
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
      timezone: users.timezone,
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
    const [member] = await db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set({
        ...(input.timezone ? { timezone: input.timezone } : {}),
        status: nextStatus,
        updatedAt: new Date(),
      }).where(eq(users.id, memberId)).returning({ id: users.id, name: users.name, email: users.email, status: users.status, timezone: users.timezone });
      if (input.timezone) {
        await tx.insert(userPreferences).values({ userId: memberId, timezone: input.timezone }).onConflictDoUpdate({
          target: userPreferences.userId,
          set: { timezone: input.timezone, updatedAt: new Date() },
        });
      }
      return [updated];
    });
    const statusChanged = existing.status !== nextStatus;
    await recordAdminAction({
      adminUsername: access.admin.username,
      action: statusChanged ? `member.${nextStatus}` : "member.settings_updated",
      resourceType: "member",
      resourceId: memberId,
      affectedMemberId: memberId,
      metadata: { changedFields: Object.keys(input), memberAuthDataUnchanged: true },
    });
    return NextResponse.json({ member, sessionPolicy: "Suspended members are blocked from Contact Book; Neon Managed Auth sessions are not directly revoked by the separate administrator identity." });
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
    const [identity] = await db.select({ authUserId: memberAuthIdentities.authUserId })
      .from(memberAuthIdentities).where(eq(memberAuthIdentities.userId, memberId)).limit(1);
    if (!identity) return apiError("This profile has not yet been linked to a Neon Managed Auth identity. Use Create or link account to provision and explicitly link an identity before deleting the profile.", 409);
    const imageRows = await db.select({ id: contacts.id, imageKey: contacts.imageKey })
      .from(contacts).where(eq(contacts.ownerId, memberId));

    await db.transaction(async (tx) => {
      await tx.insert(deletedMemberAuthUsers).values({ authUserId: identity.authUserId }).onConflictDoNothing();
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "member.deleted_from_contact_book",
        resourceType: "member",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: { email: member.email, managedAuthIdentityRequiresSeparateDeletion: true },
      });
      await tx.delete(users).where(eq(users.id, memberId));
    });

    await deleteImageObjects([
      { key: member.avatarKey, expectedPrefix: profileImagePrefix(memberId) },
      ...imageRows.map((image) => ({ key: image.imageKey, expectedPrefix: contactImagePrefix(image.id) })),
    ]);
    return NextResponse.json({
      success: true,
      managedAuthIdentityRetained: true,
      message: "Contact Book profile and owned data were deleted. The separate Neon Managed Auth identity must be removed from the Neon console if it should no longer be able to sign in.",
    });
  } catch (error) {
    return toApiError(error);
  }
}
