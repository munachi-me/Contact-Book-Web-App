import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs, memberSessions, userPreferences, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { generateCredentialSetupToken } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, toApiError } from "@/lib/http";
import { normalizeMemberEmail, resolveMemberEmailMatch } from "@/lib/member-identity-policy";
import { toSafeMember } from "@/lib/member-session";
import { paginationSchema } from "@/lib/validation";
import { getAppOrigin } from "@/lib/server-config";
import { z } from "zod";
import { getMemberUsageByIds } from "@/lib/subscriptions/usage";

const createSchema = z.object({ name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(320) });

export async function GET(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const search = query.get("q")?.trim();
    const status = query.get("status");
    const plan = query.get("plan");
    const where = and(
      search ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined,
      status === "active" || status === "suspended" ? eq(users.status, status) : undefined,
      plan === "free" || plan === "plus" || plan === "pro" ? eq(users.subscriptionPlan, plan) : undefined,
    );
    const [total] = await db.select({ value: count() }).from(users).where(where);
    const rows = await db.select({
      id: users.id, name: users.name, email: users.email, status: users.status, subscriptionPlan: users.subscriptionPlan,
      createdAt: users.createdAt, lastActiveAt: users.lastActiveAt, timezone: users.timezone,
      requiresCredentialSetup: users.requiresCredentialSetup,
    }).from(users).where(where).orderBy(desc(users.createdAt), asc(users.email)).limit(pageSize).offset((page - 1) * pageSize);
    const usageByMember = await getMemberUsageByIds(rows.map((row) => row.id));
    await recordAdminAction({ adminUsername: access.admin.username, action: "members.admin_list_viewed", resourceType: "member_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search), planFilter: plan } });
    return NextResponse.json({ members: rows.map((row) => ({ ...row, usage: usageByMember[row.id] })), total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}

class ProvisioningConflictError extends Error {}

function setupUrlFor(token: string, request: NextRequest) {
  let origin = request.nextUrl.origin;
  try {
    origin = getAppOrigin() ?? origin;
  } catch {
    // The request origin is already checked above; keep the one-time link on it.
  }
  const url = new URL("/setup-password", origin);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function POST(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);

  try {
    const input = createSchema.parse(await request.json());
    const email = normalizeMemberEmail(input.email);
    const matchingProfiles = await db.select({ id: users.id, name: users.name, email: users.email })
      .from(users).where(sql`lower(trim(${users.email})) = ${email}`).limit(2);
    const profileMatch = resolveMemberEmailMatch(matchingProfiles);
    if (profileMatch.status === "ambiguous") {
      return apiError("Multiple Contact Book profiles use this email after normalization. Resolve the duplicate profiles before provisioning an account.", 409);
    }
    const existingProfile = profileMatch.status === "unique" ? profileMatch.profile : undefined;
    const setup = generateCredentialSetupToken();
    const setupUrl = setupUrlFor(setup.token, request);
    const now = new Date();

    const member = await db.transaction(async (tx) => {
      let row: typeof users.$inferSelect | undefined;
      if (existingProfile) {
        const [existing] = await tx.select({
          id: users.id,
          passwordHash: users.passwordHash,
          requiresCredentialSetup: users.requiresCredentialSetup,
        }).from(users).where(eq(users.id, existingProfile.id)).for("update").limit(1);
        if (!existing) throw new ProvisioningConflictError("The existing profile no longer exists.");
        if (existing.passwordHash && !existing.requiresCredentialSetup) {
          throw new ProvisioningConflictError("That email address already has an active native Contact Book account.");
        }
        [row] = await tx.update(users).set({
          passwordHash: null,
          requiresCredentialSetup: true,
          credentialSetupTokenHash: setup.tokenHash,
          credentialSetupExpiresAt: setup.expiresAt,
          sessionVersion: sql`${users.sessionVersion} + 1`,
          updatedAt: now,
        }).where(eq(users.id, existing.id)).returning();
        await tx.delete(memberSessions).where(eq(memberSessions.userId, existing.id));
      } else {
        [row] = await tx.insert(users).values({
          id: randomUUID(),
          name: input.name,
          email,
          passwordHash: null,
          requiresCredentialSetup: true,
          credentialSetupTokenHash: setup.tokenHash,
          credentialSetupExpiresAt: setup.expiresAt,
          sessionVersion: 0,
          status: "active",
          subscriptionPlan: "free",
        }).returning();
      }
      if (!row) throw new Error("Member provisioning did not return a row.");
      await tx.insert(userPreferences).values({ userId: row.id }).onConflictDoNothing();
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: existingProfile ? "member.credential_setup_issued" : "member.created",
        resourceType: "member",
        resourceId: row.id,
        affectedMemberId: row.id,
        metadata: {
          email,
          linkedExistingProfile: Boolean(existingProfile),
          setupExpiresAt: setup.expiresAt.toISOString(),
        },
      });
      return row;
    });

    return NextResponse.json({
      member: toSafeMember(member),
      setupUrl,
      setupExpiresAt: setup.expiresAt.toISOString(),
      linkedExistingProfile: Boolean(existingProfile),
    }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ProvisioningConflictError) return apiError(error.message, 409);
    const message = error instanceof Error && /unique|duplicate/i.test(error.message)
      ? "That email address is already linked to a Contact Book profile."
      : undefined;
    return message ? apiError(message, 409) : toApiError(error);
  }
}
