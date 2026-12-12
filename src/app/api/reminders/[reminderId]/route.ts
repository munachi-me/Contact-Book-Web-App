import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { deleteReminder, updateReminder } from "@/lib/reminders";
import { reminderUpdateSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ reminderId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { reminderId } = await params;
    const input = reminderUpdateSchema.parse(await request.json());
    const reminder = await updateReminder(access.user.id, reminderId, input);
    await db.insert(activityLogs).values({ userId: access.user.id, action: input.status ? `reminder.${input.status}` : "reminder.updated", resourceType: "contact", resourceId: reminder.contactId, metadata: { reminderId } });
    return NextResponse.json({ reminder });
  } catch (error) {
    if (error instanceof Error && error.message.includes("not found")) return apiError(error.message, 404);
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ reminderId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { reminderId } = await params;
    const deleted = await deleteReminder(access.user.id, reminderId);
    if (!deleted) return apiError("Reminder not found.", 404);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "reminder.deleted", resourceType: "reminder", resourceId: reminderId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
