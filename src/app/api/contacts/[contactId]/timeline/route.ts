import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { addTimelineEntry, listContactTimeline } from "@/lib/contacts/timeline";
import { timelineEntryInputSchema } from "@/lib/validation";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const result = await listContactTimeline(contactId, access.member.id);
    return result ? NextResponse.json(result) : apiError("Contact not found.", 404);
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const input = timelineEntryInputSchema.parse(await request.json());
    const entry = await addTimelineEntry(contactId, access.member.id, input);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.timeline_added", resourceType: "contact", resourceId: contactId, metadata: { kind: input.kind, visibility: input.visibility } });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("not found") || error.message.includes("view access"))) return apiError(error.message, error.message.includes("view access") ? 403 : 404);
    return toApiError(error);
  }
}
