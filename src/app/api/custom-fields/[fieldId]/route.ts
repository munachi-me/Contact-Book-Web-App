import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { deleteCustomField, updateCustomField } from "@/lib/contacts/custom-fields";
import { customFieldUpdateSchema } from "@/lib/validation";



export async function PATCH(request: NextRequest, { params }: { params: Promise<{ fieldId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { fieldId } = await params;
    const input = customFieldUpdateSchema.parse(await request.json());
    const field = await updateCustomField(access.member.id, fieldId, input);
    if (!field) return apiError("Custom field not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "custom_field.updated", resourceType: "custom_field", resourceId: field.id });
    return NextResponse.json({ field });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A custom field with that key already exists.", 409);
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ fieldId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { fieldId } = await params;
    const field = await deleteCustomField(access.member.id, fieldId);
    if (!field) return apiError("Custom field not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "custom_field.deleted", resourceType: "custom_field", resourceId: fieldId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
