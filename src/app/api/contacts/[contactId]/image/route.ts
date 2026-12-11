import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contacts } from "@/db/schema";
import { getContactAccess } from "@/lib/contacts/repository";
import { requireMemberApi } from "@/lib/member-session";
import { apiError } from "@/lib/http";
import { FeatureUnavailableError } from "@/lib/subscriptions/plans";
import { effectiveImageUploadBytes, getMemberPlanDefinition, getPlatformSettings } from "@/lib/subscriptions/plan-service";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { getAppOrigin, isImageStorageConfigured } from "@/lib/server-config";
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
  if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) return apiError("Invalid request origin.", 403);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission === "viewer") return apiError("You only have view access to this contact.", 403);
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const [plan, settings] = await Promise.all([getMemberPlanDefinition(resource.contact.ownerId), getPlatformSettings()]);
    if (!plan.features.contactPhotos) throw new FeatureUnavailableError({ feature: "contactPhotos", plan: plan.id, planName: plan.name });
    const maxBytes = effectiveImageUploadBytes(plan, settings);
    if (maxBytes <= 0) throw new FeatureUnavailableError({ feature: "contactPhotos", plan: plan.id, planName: plan.name });
    const image = await readImageUpload(request, maxBytes);
    const prefix = contactImagePrefix(contactId);
    const nextKey = makeContactImageKey(contactId);
    let previousKey: string | null = null;
    try {
      await db.transaction(async (tx) => {
        const [contact] = await tx.select({ ownerId: contacts.ownerId, imageKey: contacts.imageKey }).from(contacts)
          .where(eq(contacts.id, contactId)).for("update").limit(1);
        if (!contact || contact.ownerId !== resource.contact.ownerId) throw new Error("Contact no longer exists.");
        previousKey = contact.imageKey;
        if (!await putImageObject(nextKey, image.bytes)) throw new Error("Image storage is not configured.");
        const [updated] = await tx.update(contacts).set({ imageKey: nextKey, updatedAt: new Date() })
          .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId))).returning({ id: contacts.id });
        if (!updated) throw new Error("Contact no longer exists.");
      });
    } catch {
      await deleteImageObject(nextKey, prefix);
      return apiError("Could not save the contact image.", 503);
    }
    await deleteImageObject(previousKey, prefix);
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
  if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) return apiError("Invalid request origin.", 403);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission === "viewer") return apiError("You only have view access to this contact.", 403);
    const [contact] = await db.transaction(async (tx) => {
      const [existing] = await tx.select({ imageKey: contacts.imageKey }).from(contacts)
        .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId))).for("update").limit(1);
      if (!existing) return [undefined];
      const [updated] = await tx.update(contacts).set({ imageKey: null, updatedAt: new Date() })
        .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, resource.contact.ownerId))).returning({ id: contacts.id });
      return updated ? [existing] : [undefined];
    });
    if (!contact) return apiError("Contact not found.", 404);
    await deleteImageObject(contact.imageKey, contactImagePrefix(contactId));
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.image_removed", resourceType: "contact", resourceId: contactId });
    return NextResponse.json({ success: true, hasImage: false });
  } catch (error) {
    return imageRouteError(error);
  }
}
