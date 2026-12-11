import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { listMemberSessions, requireMemberApi, revokeMemberSession } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const revokeSchema = z.object({ sessionId: z.string().uuid() });

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const sessions = await listMemberSessions(access.member.id);
    return NextResponse.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  const access = await requireMemberApi();
  if (!access.member || !access.sessionId) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const { sessionId } = revokeSchema.parse(await request.json());
    if (sessionId === access.sessionId) return apiError("Use sign out to end the current session.", 422);
    const revoked = await revokeMemberSession(access.member.id, sessionId);
    if (!revoked) return apiError("Session not found.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "settings.session_revoked", resourceType: "session", resourceId: sessionId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
