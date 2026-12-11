import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { createCustomField, listCustomFields } from "@/lib/contacts/custom-fields";
import { customFieldInputSchema } from "@/lib/validation";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    return NextResponse.json({ fields: await listCustomFields(access.member.id) });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A custom field with that key already exists.", 409);
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = customFieldInputSchema.parse(await request.json());
    const field = await createCustomField(access.member.id, input);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "custom_field.created", resourceType: "custom_field", resourceId: field.id, metadata: { key: field.key } });
    return NextResponse.json({ field }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A custom field with that key already exists.", 409);
    return toApiError(error);
  }
}
