import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, users } from "@/db/schema";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.object({ name: z.string().trim().min(2).max(120) });

export async function PATCH(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const input = profileSchema.parse(await request.json());
    const [member] = await db.update(users).set({ name: input.name, updatedAt: new Date() })
      .where(eq(users.id, access.member.id)).returning({ id: users.id, name: users.name, email: users.email });
    await db.insert(activityLogs).values({ userId: access.member.id, action: "settings.profile_updated", resourceType: "user", resourceId: access.member.id });
    return NextResponse.json({ member }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}
