import { NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { findDuplicateSuggestions } from "@/lib/contacts/duplicates";
import { findRecentMerges } from "@/lib/contacts/merge";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const [suggestions, recentMerges] = await Promise.all([findDuplicateSuggestions(access.member.id), findRecentMerges(access.member.id)]);
    if (suggestions.length) await db.insert(activityLogs).values({ userId: access.member.id, action: "duplicates.reviewed", resourceType: "duplicate_review", metadata: { suggestions: suggestions.length } });
    return NextResponse.json({ suggestions, recentMerges });
  } catch (error) {
    return toApiError(error);
  }
}
