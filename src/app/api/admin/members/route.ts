import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs, memberAuthIdentities, userPreferences, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { apiError, toApiError } from "@/lib/http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { createManagedAuthIdentity, ManagedAuthIdentityError } from "@/lib/member-identities";
import { normalizeMemberEmail, resolveMemberEmailMatch } from "@/lib/member-identity-policy";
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
    }).from(users).where(where).orderBy(desc(users.createdAt), asc(users.email)).limit(pageSize).offset((page - 1) * pageSize);
    const usageByMember = await getMemberUsageByIds(rows.map((row) => row.id));
    await recordAdminAction({ adminUsername: access.admin.username, action: "members.admin_list_viewed", resourceType: "member_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search), planFilter: plan } });
    return NextResponse.json({ members: rows.map((row) => ({ ...row, usage: usageByMember[row.id] })), total: Number(total?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  const origin = request.headers.get("origin");
  if (!isAllowedRequestOrigin(origin, request, [getAppOrigin()])) return apiError("Invalid request origin.", 403);
  const managedAuthOrigin = origin ?? getAppOrigin() ?? request.nextUrl.origin;
  let createdIdentityId: string | null = null;
  try {
    const input = createSchema.parse(await request.json());
    const email = normalizeMemberEmail(input.email);
    const matchingProfiles = await db.select({ id: users.id, name: users.name, email: users.email })
      .from(users).where(sql`lower(trim(${users.email})) = ${email}`).limit(2);
    const profileMatch = resolveMemberEmailMatch(matchingProfiles);
    if (profileMatch.status === "ambiguous") {
      return apiError("Multiple Contact Book profiles use this email after normalization. Resolve the duplicate profiles before provisioning or linking a Managed Auth identity.", 409);
    }
    const existingProfile = profileMatch.status === "unique" ? profileMatch.profile : undefined;
    if (existingProfile) {
      const [existingIdentity] = await db.select({ authUserId: memberAuthIdentities.authUserId })
        .from(memberAuthIdentities).where(eq(memberAuthIdentities.userId, existingProfile.id)).limit(1);
      if (existingIdentity) return apiError("That email address already has a linked Contact Book and Neon Auth account.", 409);
    }

    // If a pre-Neon Contact Book profile already exists, explicitly link the
    // new Neon identity to its stable local ID. Never infer that link from an
    // unverified self-registered email address.
    const identityName = existingProfile?.name.trim() || input.name;
    const initialPassword = randomBytes(24).toString("base64url");
    const identity = await createManagedAuthIdentity({ name: identityName, email, password: initialPassword, origin: managedAuthOrigin });
    createdIdentityId = identity.id;
    if (identity.email !== email) return apiError(`Managed Auth created identity ${identity.id}, but returned a different email address. No local profile was linked; reconcile the identity before retrying.`, 502);
    const localUserId = existingProfile?.id ?? randomUUID();

    const member = await db.transaction(async (tx) => {
      const recordProvisioningAudit = (memberId: string) => tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: existingProfile ? "member.managed_auth_linked" : "member.created",
        resourceType: "member",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: { email, linkedExistingProfile: Boolean(existingProfile) },
      });

      if (existingProfile) {
        await tx.insert(memberAuthIdentities).values({ authUserId: identity.id, userId: existingProfile.id });
        await tx.insert(userPreferences).values({ userId: existingProfile.id }).onConflictDoNothing();
        const [linked] = await tx.select({ id: users.id, name: users.name, email: users.email, status: users.status, createdAt: users.createdAt })
          .from(users).where(eq(users.id, existingProfile.id)).limit(1);
        if (!linked) throw new Error("Existing Contact Book profile disappeared during Managed Auth linking.");
        await recordProvisioningAudit(linked.id);
        return linked;
      }

      const [created] = await tx.insert(users).values({
        id: localUserId,
        name: identity.name.trim().slice(0, 120) || input.name,
        email: identity.email,
        emailVerified: Boolean(identity.emailVerified),
        status: "active",
      }).returning({ id: users.id, name: users.name, email: users.email, status: users.status, createdAt: users.createdAt });
      if (!created) throw new Error("Member profile insert did not return a row.");
      await tx.insert(memberAuthIdentities).values({ authUserId: identity.id, userId: localUserId });
      await tx.insert(userPreferences).values({ userId: localUserId });
      await recordProvisioningAudit(created.id);
      return created;
    });
    return NextResponse.json({ member, initialPassword, linkedExistingProfile: Boolean(existingProfile) }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ManagedAuthIdentityError) return apiError(error.message, error.status);
    if (createdIdentityId) {
      return apiError(`Managed Auth created identity ${createdIdentityId}, but Contact Book could not complete the local profile link. Do not retry until the identity and local profile have been reconciled.`, 503);
    }
    const message = error instanceof Error && /unique|duplicate/i.test(error.message) ? "That email address is already linked to a Contact Book profile." : undefined;
    return message ? apiError(message, 409) : toApiError(error);
  }
}
