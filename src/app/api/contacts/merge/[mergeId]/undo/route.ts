import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { undoMerge } from "@/lib/contacts/merge";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ mergeId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { mergeId } = await params;
    const event = await undoMerge(access.member.id, mergeId);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.merge_undone", resourceType: "contact", resourceId: event.primaryContactId, metadata: { mergeId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("not found") || error.message.includes("already") || error.message.includes("seven days"))) return apiError(error.message, 409);
    return toApiError(error);
  }
}
