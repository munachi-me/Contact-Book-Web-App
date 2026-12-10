import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError } from "@/lib/http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { isImageStorageConfigured } from "@/lib/server-config";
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
  if (!isAllowedRequestOrigin(origin, request, [process.env.NEXT_PUBLIC_APP_URL])) return apiError("Invalid request origin.", 403);
  try {
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const image = await readImageUpload(request);
    const prefix = profileImagePrefix(access.member.id);
    const nextKey = makeProfileImageKey(access.member.id);
    if (!await putImageObject(nextKey, image.bytes)) return apiError("Image storage is not configured.", 503);
    try {
      const [updated] = await db.update(users).set({ avatarKey: nextKey, updatedAt: new Date() })
        .where(eq(users.id, access.member.id)).returning({ id: users.id });
      if (!updated) throw new Error("Profile no longer exists.");
    } catch {
      await deleteImageObject(nextKey, prefix);
      return apiError("Could not save the profile image.", 503);
    }
    await deleteImageObject(access.member.avatarKey, prefix);
    return NextResponse.json({ success: true, hasImage: true });
  } catch (error) {
    return imageRouteError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [process.env.NEXT_PUBLIC_APP_URL])) return apiError("Invalid request origin.", 403);
  try {
    const prefix = profileImagePrefix(access.member.id);
    await db.update(users).set({ avatarKey: null, updatedAt: new Date() }).where(eq(users.id, access.member.id));
    await deleteImageObject(access.member.avatarKey, prefix);
    return NextResponse.json({ success: true, hasImage: false });
  } catch (error) {
    return imageRouteError(error);
  }
}
