import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs, users } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";

const profileSchema = z.object({ name: z.string().trim().min(2).max(120) });

export async function PATCH(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const input = profileSchema.parse(await request.json());
    const authResult = await getMemberAuth().updateUser({ name: input.name });
    if (authResult.error) return apiError("Could not update the Managed Auth profile. Please try again.", 502);

    const [member] = await db.update(users).set({ name: input.name, updatedAt: new Date() })
      .where(eq(users.id, access.member.id)).returning({ id: users.id, name: users.name, email: users.email });
    await db.insert(activityLogs).values({ userId: access.member.id, action: "settings.profile_updated", resourceType: "user", resourceId: access.member.id });
    return NextResponse.json({ member });
  } catch (error) {
    return toApiError(error);
  }
}
