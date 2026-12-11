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
 * Serialize all quota-sensitive writes for one member on their profile row.
 * Every creation/import/invitation acceptance path takes this lock before
 * reading usage, so concurrent requests cannot both spend the same capacity.
 */
export async function lockMemberPlan(executor: QuotaSelectExecutor, memberId: string): Promise<PlanDefinition> {
  const [member] = await executor.select({ plan: users.subscriptionPlan })
    .from(users).where(eq(users.id, memberId)).for("update").limit(1);
  if (!member) throw new Error("Member not found while checking subscription quota.");
  return getPlanDefinitionForExecutor(executor, member.plan);
}

export async function assertMemberFeature(
  executor: QuotaSelectExecutor,
  memberId: string,
  feature: PlanFeature,
) {
  const plan = await lockMemberPlan(executor, memberId);
  assertPlanFeature(plan, feature);
  return plan;
}

export async function assertQuotaForPlan(
  executor: QuotaSelectExecutor,
  memberId: string,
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
      const [row] = await executor.select({ value: count() }).from(contacts).where(eq(contacts.ownerId, memberId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "groups": {
      const [row] = await executor.select({ value: count() }).from(groups).where(eq(groups.ownerId, memberId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "companies": {
      const [row] = await executor.select({ value: count() }).from(companies).where(eq(companies.ownerId, memberId));
      current = Number(row?.value ?? 0);
      break;
    }
    case "activeSharingRelationships": {
      const [contactRows, groupRows] = await Promise.all([
        executor.select({ value: count() }).from(contactShares).where(and(eq(contactShares.ownerId, memberId), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, now)))),
        executor.select({ value: count() }).from(groupShares).where(and(eq(groupShares.ownerId, memberId), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, now)))),
      ]);
      current = Number(contactRows[0]?.value ?? 0) + Number(groupRows[0]?.value ?? 0);
      break;
    }
    case "pendingInvitations": {
      const [row] = await executor.select({ value: count() }).from(shareInvitations).where(and(
        eq(shareInvitations.ownerId, memberId),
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
        eq(contactImportEvents.userId, memberId),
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

export async function assertMemberQuota(
  executor: QuotaSelectExecutor,
  memberId: string,
  resource: QuotaResource,
  requested = 1,
  now = new Date(),
) {
  const plan = await lockMemberPlan(executor, memberId);
  return assertQuotaForPlan(executor, memberId, plan, resource, requested, now);
}
