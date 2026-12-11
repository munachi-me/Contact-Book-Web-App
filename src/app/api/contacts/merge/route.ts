import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { mergeContacts } from "@/lib/contacts/merge";

const field = z.enum(["primary", "secondary"]);
const schema = z.object({
  primaryId: z.string().uuid(),
  secondaryId: z.string().uuid(),
  selections: z.object({
    firstName: field.optional(), middleName: field.optional(), lastName: field.optional(), displayName: field.optional(),
    jobTitle: field.optional(), website: field.optional(), birthday: field.optional(), companyId: field.optional(), isFavorite: field.optional(),
  }).optional(),
});

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = schema.parse(await request.json());
    const event = await mergeContacts(access.member.id, input.primaryId, input.secondaryId, input.selections);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "contact.merged", resourceType: "contact", resourceId: input.primaryId, metadata: { secondaryContactId: input.secondaryId, mergeId: event.id } });
    return NextResponse.json({ merge: { id: event.id, primaryContactId: event.primaryContactId, secondaryContactId: event.secondaryContactId, createdAt: event.createdAt } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("must belong")) return apiError(error.message, 404);
    return toApiError(error);
  }
}
