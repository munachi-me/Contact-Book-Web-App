import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contacts } from "@/db/schema";
import { getContactAccess } from "@/lib/contacts/repository";
import { requireMemberApi } from "@/lib/member-session";
import { apiError } from "@/lib/http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { isImageStorageConfigured } from "@/lib/server-config";
import {
  contactImagePrefix,
  deleteImageObject,
  getImageObject,
  makeContactImageKey,
  putImageObject,
} from "@/lib/storage/images";
import { imageResponse, imageRouteError, readImageUpload } from "@/lib/storage/image-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ contactId: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource?.contact.imageKey) return apiError("Contact image not found.", 404);
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const image = await getImageObject(resource.contact.imageKey, contactImagePrefix(contactId));
    return image ? imageResponse(image.bytes) : apiError("Contact image not found.", 404);
  } catch (error) {
    return imageRouteError(error);
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [process.env.NEXT_PUBLIC_APP_URL])) return apiError("Invalid request origin.", 403);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission === "viewer") return apiError("You only have view access to this contact.", 403);
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const image = await readImageUpload(request);
    const prefix = contactImagePrefix(contactId);
    const nextKey = makeContactImageKey(contactId);
    if (!await putImageObject(nextKey, image.bytes)) return apiError("Image storage is not configured.", 503);
    try {
      const [updated] = await db.update(contacts).set({ imageKey: nextKey, updatedAt: new Date() })
        .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId))).returning({ id: contacts.id });
      if (!updated) throw new Error("Contact no longer exists.");
    } catch {
      await deleteImageObject(nextKey, prefix);
      return apiError("Could not save the contact image.", 503);
    }
    await deleteImageObject(resource.contact.imageKey, prefix);
    await db.insert(activityLogs).values({
      userId: access.member.id,
      action: "contact.image_updated",
      resourceType: "contact",
      resourceId: contactId,
      metadata: { editedBy: access.member.id === resource.contact.ownerId ? "owner" : "shared_editor" },
    });
    return NextResponse.json({ success: true, hasImage: true });
  } catch (error) {
    return imageRouteError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [process.env.NEXT_PUBLIC_APP_URL])) return apiError("Invalid request origin.", 403);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission === "viewer") return apiError("You only have view access to this contact.", 403);
    await db.update(contacts).set({ imageKey: null, updatedAt: new Date() })
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId)));
    await deleteImageObject(resource.contact.imageKey, contactImagePrefix(contactId));
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.image_removed", resourceType: "contact", resourceId: contactId });
    return NextResponse.json({ success: true, hasImage: false });
  } catch (error) {
    return imageRouteError(error);
  }
}
