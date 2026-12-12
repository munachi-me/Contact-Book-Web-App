import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { deleteTimelineEntry } from "@/lib/contacts/timeline";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ contactId: string; entryId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId, entryId } = await params;
    const deleted = await deleteTimelineEntry(entryId, contactId, access.user.id);
    if (!deleted) return apiError("Timeline entry not found.", 404);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "contact.timeline_deleted", resourceType: "contact", resourceId: contactId, metadata: { entryId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("not found") || error.message.includes("cannot delete"))) return apiError(error.message, error.message.includes("cannot delete") ? 403 : 404);
    return toApiError(error);
  }
}
