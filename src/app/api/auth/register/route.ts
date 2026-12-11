import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, userPreferences, users } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { normalizeMemberEmail } from "@/lib/member-identity-policy";
import { createMemberSession, toSafeMember } from "@/lib/member-session";
import { isMemberAuthConfigured } from "@/lib/server-config";
import { memberRegistrationSchema } from "@/lib/validation";
import { getDefaultPlanId, isRegistrationOpen } from "@/lib/subscriptions/plan-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  if (!isMemberAuthConfigured()) return apiError("Member registration is temporarily unavailable.", 503);
  if (!(await isRegistrationOpen())) return apiError("Registration is currently closed.", 403);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Registration request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Registration request must be valid JSON.", 400);
      throw error;
    }

    const input = memberRegistrationSchema.parse(body);
    const email = normalizeMemberEmail(input.email);
    const [existing] = await db.select({ id: users.id }).from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`).limit(1);
    if (existing) return apiError("An account with this email already exists.", 409);

    const passwordHash = await hashPassword(input.password);
    const defaultPlan = await getDefaultPlanId();
    const member = await db.transaction(async (tx) => {
      const [created] = await tx.insert(users).values({
        id: randomUUID(),
        name: input.name.trim(),
        email,
        passwordHash,
        requiresCredentialSetup: false,
        sessionVersion: 0,
        status: "active",
        subscriptionPlan: defaultPlan,
        lastActiveAt: new Date(),
      }).returning();
      if (!created) throw new Error("Member registration did not return a row.");
      await tx.insert(userPreferences).values({ userId: created.id }).onConflictDoNothing();
      await tx.insert(activityLogs).values({
        userId: created.id,
        action: "member.registered",
        resourceType: "member",
        resourceId: created.id,
        metadata: { plan: defaultPlan },
      });
      return created;
    });

    await createMemberSession(member.id, member.sessionVersion, request);
    return NextResponse.json({ user: toSafeMember(member) }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof Error && /unique|duplicate/i.test(error.message)) {
      return apiError("An account with this email already exists.", 409);
    }
    return toApiError(error);
  }
}
