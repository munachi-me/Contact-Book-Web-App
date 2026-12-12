import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { undoMerge } from "@/lib/contacts/merge";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ mergeId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { mergeId } = await params;
    const event = await undoMerge(access.user.id, mergeId);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "contact.merge_undone", resourceType: "contact", resourceId: event.primaryContactId, metadata: { mergeId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("not found") || error.message.includes("already") || error.message.includes("seven days"))) return apiError(error.message, 409);
    return toApiError(error);
  }
}
