import { NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { findDuplicateSuggestions } from "@/lib/contacts/duplicates";
import { findRecentMerges } from "@/lib/contacts/merge";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const [suggestions, recentMerges] = await Promise.all([findDuplicateSuggestions(access.user.id), findRecentMerges(access.user.id)]);
    if (suggestions.length) await db.insert(activityLogs).values({ userId: access.user.id, action: "duplicates.reviewed", resourceType: "duplicate_review", metadata: { suggestions: suggestions.length } });
    return NextResponse.json({ suggestions, recentMerges });
  } catch (error) {
    return toApiError(error);
  }
}
