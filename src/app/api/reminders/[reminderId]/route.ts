import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { deleteReminder, updateReminder } from "@/lib/reminders";
import { reminderUpdateSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ reminderId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { reminderId } = await params;
    const input = reminderUpdateSchema.parse(await request.json());
    const reminder = await updateReminder(access.member.id, reminderId, input);
    await db.insert(activityLogs).values({ userId: access.member.id, action: input.status ? `reminder.${input.status}` : "reminder.updated", resourceType: "contact", resourceId: reminder.contactId, metadata: { reminderId } });
    return NextResponse.json({ reminder });
  } catch (error) {
    if (error instanceof Error && error.message.includes("not found")) return apiError(error.message, 404);
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ reminderId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { reminderId } = await params;
    const deleted = await deleteReminder(access.member.id, reminderId);
    if (!deleted) return apiError("Reminder not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "reminder.deleted", resourceType: "reminder", resourceId: reminderId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
