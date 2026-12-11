import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError } from "@/lib/http";
import { FeatureUnavailableError } from "@/lib/subscriptions/plans";
import { effectiveImageUploadBytes, getMemberPlanDefinition, getPlatformSettings } from "@/lib/subscriptions/plan-service";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { getAppOrigin, isImageStorageConfigured } from "@/lib/server-config";
import {
  deleteImageObject,
  getImageObject,
  makeProfileImageKey,
  profileImagePrefix,
  putImageObject,
} from "@/lib/storage/images";
import { imageResponse, imageRouteError, readImageUpload } from "@/lib/storage/image-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    if (!access.member.avatarKey) return apiError("Profile image not found.", 404);
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const image = await getImageObject(access.member.avatarKey, profileImagePrefix(access.member.id));
    return image ? imageResponse(image.bytes) : apiError("Profile image not found.", 404);
  } catch (error) {
    return imageRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) return apiError("Invalid request origin.", 403);
  try {
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const [plan, settings] = await Promise.all([getMemberPlanDefinition(access.member.id), getPlatformSettings()]);
    if (!plan.features.memberProfilePhoto || plan.limits.profilePictures <= 0) throw new FeatureUnavailableError({ feature: "memberProfilePhoto", plan: plan.id, planName: plan.name });
    const maxBytes = effectiveImageUploadBytes(plan, settings);
    if (maxBytes <= 0) throw new FeatureUnavailableError({ feature: "memberProfilePhoto", plan: plan.id, planName: plan.name });
    const image = await readImageUpload(request, maxBytes);
    const prefix = profileImagePrefix(access.member.id);
    const nextKey = makeProfileImageKey(access.member.id);
    let previousKey: string | null = null;
    try {
      await db.transaction(async (tx) => {
        const [profile] = await tx.select({ avatarKey: users.avatarKey }).from(users)
          .where(eq(users.id, access.member!.id)).for("update").limit(1);
        if (!profile) throw new Error("Profile no longer exists.");
        previousKey = profile.avatarKey;
        if (!await putImageObject(nextKey, image.bytes)) throw new Error("Image storage is not configured.");
        const [updated] = await tx.update(users).set({ avatarKey: nextKey, updatedAt: new Date() })
          .where(eq(users.id, access.member!.id)).returning({ id: users.id });
        if (!updated) throw new Error("Profile no longer exists.");
      });
    } catch {
      await deleteImageObject(nextKey, prefix);
      return apiError("Could not save the profile image.", 503);
    }
    await deleteImageObject(previousKey, prefix);
    return NextResponse.json({ success: true, hasImage: true });
  } catch (error) {
    return imageRouteError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) return apiError("Invalid request origin.", 403);
  try {
    const prefix = profileImagePrefix(access.member.id);
    const [profile] = await db.transaction(async (tx) => {
      const [existing] = await tx.select({ avatarKey: users.avatarKey }).from(users)
        .where(eq(users.id, access.member!.id)).for("update").limit(1);
      if (!existing) return [undefined];
      const [updated] = await tx.update(users).set({ avatarKey: null, updatedAt: new Date() })
        .where(eq(users.id, access.member!.id)).returning({ id: users.id });
      return updated ? [existing] : [undefined];
    });
    if (!profile) return apiError("Profile image could not be removed.", 404);
    await deleteImageObject(profile.avatarKey, prefix);
    return NextResponse.json({ success: true, hasImage: false });
  } catch (error) {
    return imageRouteError(error);
  }
}
