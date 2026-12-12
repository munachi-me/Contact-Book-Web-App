import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { createCustomField, listCustomFields } from "@/lib/contacts/custom-fields";
import { customFieldInputSchema } from "@/lib/validation";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    return NextResponse.json({ fields: await listCustomFields(access.user.id) });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A custom field with that key already exists.", 409);
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = customFieldInputSchema.parse(await request.json());
    const field = await createCustomField(access.user.id, input);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "custom_field.created", resourceType: "custom_field", resourceId: field.id, metadata: { key: field.key } });
    return NextResponse.json({ field }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A custom field with that key already exists.", 409);
    return toApiError(error);
  }
}
