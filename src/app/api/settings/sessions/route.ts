import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const revokeSchema = z.object({ sessionId: z.string().min(1).max(255) });

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const result = await getMemberAuth().listSessions();
    if (result.error) return apiError("Could not load your sessions. Please try again.", 502);
    const sessions = Array.isArray(result.data) ? result.data : [];
    return NextResponse.json({ sessions: sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      userAgent: session.userAgent ?? null,
      ipAddress: session.ipAddress ?? null,
    })) });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member || !access.sessionId) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const { sessionId } = revokeSchema.parse(await request.json());
    if (sessionId === access.sessionId) return apiError("Use sign out to end the current session.", 422);
    const listResult = await getMemberAuth().listSessions();
    if (listResult.error) return apiError("Could not load your sessions. Please try again.", 502);
    const session = Array.isArray(listResult.data) ? listResult.data.find((item) => item.id === sessionId) : undefined;
    if (!session) return apiError("Session not found.", 404);
    const result = await getMemberAuth().revokeSession({ token: session.token });
    if (result.error) return apiError("Could not revoke that session. Please try again.", 502);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "settings.session_revoked", resourceType: "session", resourceId: sessionId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
