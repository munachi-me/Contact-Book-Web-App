import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { createReminder, listMemberReminders, syncReminderNotifications } from "@/lib/reminders";
import { reminderInputSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    await syncReminderNotifications(access.member.id);
    const contactId = request.nextUrl.searchParams.get("contactId") ?? undefined;
    const reminders = await listMemberReminders(access.member.id, contactId);
    return NextResponse.json({ reminders });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = reminderInputSchema.parse(await request.json());
    const reminder = await createReminder(access.member.id, input);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "reminder.created", resourceType: "contact", resourceId: input.contactId, metadata: { reminderId: reminder.id, dueAt: reminder.dueAt.toISOString() } });
    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("not found") || error.message.includes("view access"))) return apiError(error.message, error.message.includes("view access") ? 403 : 404);
    return toApiError(error);
  }
}
