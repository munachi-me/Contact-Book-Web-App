import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, groupShares } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const permissionSchema = z.object({ permission: z.enum(["viewer", "editor"]) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ shareId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { shareId } = await params;
    const { permission } = permissionSchema.parse(await request.json());
    const [share] = await db.update(groupShares).set({ permission })
      .where(and(eq(groupShares.id, shareId), eq(groupShares.ownerId, access.member.id))).returning();
    if (!share) return apiError("Sharing relationship not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.group_permission_changed", resourceType: "group_share", resourceId: shareId, metadata: { permission } });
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
    const [share] = await db.delete(groupShares).where(and(eq(groupShares.id, shareId), eq(groupShares.ownerId, access.member.id))).returning({ id: groupShares.id, groupId: groupShares.groupId });
    if (!share) return apiError("Sharing relationship not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "sharing.group_revoked", resourceType: "group", resourceId: share.groupId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
