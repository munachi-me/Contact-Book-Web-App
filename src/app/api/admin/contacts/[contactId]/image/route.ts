import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { apiError } from "@/lib/http";
import { isImageStorageConfigured } from "@/lib/server-config";
import { contactImagePrefix, getImageObject } from "@/lib/storage/images";
import { imageResponse, imageRouteError } from "@/lib/storage/image-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { contactId } = await params;
    const [contact] = await db.select({ imageKey: contacts.imageKey, ownerId: contacts.ownerId })
      .from(contacts).where(eq(contacts.id, contactId)).limit(1);
    if (!contact?.imageKey) return apiError("Contact image not found.", 404);
    if (!isImageStorageConfigured()) return apiError("Image storage is not configured.", 503);
    const image = await getImageObject(contact.imageKey, contactImagePrefix(contactId));
    if (!image) return apiError("Contact image not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: "contact.image_viewed", resourceType: "contact_image", resourceId: contactId, affectedMemberId: contact.ownerId });
    return imageResponse(image.bytes);
  } catch (error) {
    return imageRouteError(error);
  }
}
