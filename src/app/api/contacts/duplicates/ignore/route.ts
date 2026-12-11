import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { ignoreDuplicatePair } from "@/lib/contacts/duplicates";

const schema = z.object({ contactAId: z.string().uuid(), contactBId: z.string().uuid() });

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = schema.parse(await request.json());
    await ignoreDuplicatePair(access.member.id, input.contactAId, input.contactBId);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "duplicates.ignored", resourceType: "contact", resourceId: input.contactAId, metadata: { otherContactId: input.contactBId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message.includes("must belong")) return apiError(error.message, 404);
    return toApiError(error);
  }
}
