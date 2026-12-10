import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contactShares } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { apiError, toApiError } from "@/lib/http";

const schema = z.object({ permission: z.enum(["viewer", "editor"]) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ shareId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { shareId } = await params;
    const { permission } = schema.parse(await request.json());
    const [share] = await db.update(contactShares).set({ permission }).where(eq(contactShares.id, shareId)).returning();
    if (!share) return apiError("Sharing relationship not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: "sharing.permission_changed", resourceType: "contact_share", resourceId: shareId, affectedMemberId: share.ownerId, metadata: { permission } });
    return NextResponse.json({ share });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ shareId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { shareId } = await params;
    const [share] = await db.delete(contactShares).where(eq(contactShares.id, shareId)).returning({ id: contactShares.id, ownerId: contactShares.ownerId });
    if (!share) return apiError("Sharing relationship not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: "sharing.access_revoked", resourceType: "contact_share", resourceId: shareId, affectedMemberId: share.ownerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
