import "server-only";
import { and, count, eq, gt, gte, isNull, lt, or } from "drizzle-orm";
import {
  companies,
  contactImportEvents,
  contactShares,
  contacts,
  groupShares,
  groups,
  shareInvitations,
  users,
} from "@/db/schema";
import {
  assertQuotaCapacity,
  getUtcMonthWindow,
  type PlanFeature,
  type QuotaResource,
  type SubscriptionPlanId,
} from "@/lib/subscriptions/plans";
import {
  assertPlanFeature,
  getPlanDefinitionForExecutor,
  type PlanDefinition,
  type PlanSelectExecutor,
} from "@/lib/subscriptions/plan-service";

export type QuotaSelectExecutor = PlanSelectExecutor;

/**
 * Serialize all quota-sensitive writes for one user on their profile row.
 * Every creation/import/invitation acceptance path takes this lock before
 * reading usage, so concurrent requests cannot both spend the same capacity.
 */
export async function lockUserPlan(executor: QuotaSelectExecutor, userId: string): Promise<PlanDefinition> {
  const [user] = await executor.select({ plan: users.subscriptionPlan })
    .from(users).where(eq(users.id, userId)).for("update").limit(1);
  if (!user) throw new Error("User not found while checking subscription quota.");
  return getPlanDefinitionForExecutor(executor, user.plan);
}

export async function assertUserFeature(
  executor: QuotaSelectExecutor,
  userId: string,
  feature: PlanFeature,
) {
  const plan = await lockUserPlan(executor, userId);
  assertPlanFeature(plan, feature);
  return plan;
}

export async function assertQuotaForPlan(
  executor: QuotaSelectExecutor,
  userId: string,
  plan: SubscriptionPlanId | PlanDefinition,
  resource: QuotaResource,
  requested = 1,
  now = new Date(),
) {
  const definition = typeof plan === "string"
    ? await getPlanDefinitionForExecutor(executor, plan as SubscriptionPlanId)
    : plan;
  let current = 0;
  let resetAt: Date | undefined;

  switch (resource) {
    case "contacts": {
      const [row] = await executor.select({ value: count() }).from(contacts).where(eq(contacts.ownerId, userId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "groups": {
      const [row] = await executor.select({ value: count() }).from(groups).where(eq(groups.ownerId, userId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "companies": {
      const [row] = await executor.select({ value: count() }).from(companies).where(eq(companies.ownerId, userId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "activeSharingRelationships": {
      const [contactRows, groupRows] = await Promise.all([
        executor.select({ value: count() }).from(contactShares).where(and(eq(contactShares.ownerId, userId), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, now)))),
        executor.select({ value: count() }).from(groupShares).where(and(eq(groupShares.ownerId, userId), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, now)))),
      ]);
      current = Number(contactRows[0]?.value ?? 0) + Number(groupRows[0]?.value ?? 0);
      break;
    }
    case "pendingInvitations": {
      const [row] = await executor.select({ value: count() }).from(shareInvitations).where(and(
        eq(shareInvitations.ownerId, userId),
        eq(shareInvitations.status, "pending"),
        or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, now)),
      ));
      current = Number(row?.value ?? 0);
      break;
    }
    case "csvImportsPerMonth":
    case "vcardImportsPerMonth": {
      const window = getUtcMonthWindow(now);
      resetAt = window.end;
      const format = resource === "csvImportsPerMonth" ? "csv" : "vcard";
      const [row] = await executor.select({ value: count() }).from(contactImportEvents).where(and(
        eq(contactImportEvents.userId, userId),
        eq(contactImportEvents.format, format),
        gte(contactImportEvents.createdAt, window.start),
        lt(contactImportEvents.createdAt, window.end),
      ));
      current = Number(row?.value ?? 0);
      break;
    }
  }

  assertQuotaCapacity({
    resource,
    current,
    requested,
    plan: definition.id,
    planName: definition.name,
    limits: definition.limits,
    resetAt,
  });
  return { current, resetAt, plan: definition };
}

export async function assertUserQuota(
  executor: QuotaSelectExecutor,
  userId: string,
  resource: QuotaResource,
  requested = 1,
  now = new Date(),
) {
  const plan = await lockUserPlan(executor, userId);
  return assertQuotaForPlan(executor, userId, plan, resource, requested, now);
}
