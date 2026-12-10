import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, contactShares } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const permissionSchema = z.object({ permission: z.enum(["viewer", "editor"]) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ shareId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { shareId } = await params;
    const { permission } = permissionSchema.parse(await request.json());
    const [share] = await db.update(contactShares).set({ permission })
      .where(and(eq(contactShares.id, shareId), eq(contactShares.ownerId, access.member.id))).returning();
    if (!share) return apiError("Sharing relationship not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.contact_permission_changed", resourceType: "contact_share", resourceId: shareId, metadata: { permission } });
    return NextResponse.json({ share });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ shareId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { shareId } = await params;
    const [share] = await db.delete(contactShares).where(and(eq(contactShares.id, shareId), eq(contactShares.ownerId, access.member.id))).returning({ id: contactShares.id, contactId: contactShares.contactId });
    if (!share) return apiError("Sharing relationship not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.contact_revoked", resourceType: "contact", resourceId: share.contactId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
