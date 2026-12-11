import "server-only";
import { and, asc, count, eq, gt, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  companies,
  contactImportEvents,
  contactShares,
  contacts,
  groupShares,
  groups,
  shareInvitations,
  users,
} from "@/db/schema";
import { getUtcMonthWindow, type PlanDefinition, type SubscriptionPlanId } from "@/lib/subscriptions/plans";
import { getPlanDefinitions } from "@/lib/subscriptions/plan-service";

export type MemberUsage = {
  contacts: number;
  groups: number;
  companies: number;
  activeSharingRelationships: number;
  pendingInvitations: number;
  csvImportsPerMonth: number;
  vcardImportsPerMonth: number;
  profilePictures: number;
  storedImages: number;
  monthStartsAt: string;
  resetsAt: string;
};

export type PlanAnalytics = {
  plan: PlanDefinition;
  members: number;
  activeMembers: number;
  contacts: number;
  groups: number;
  companies: number;
  nearLimit: number;
  atLimit: number;
  exceeding: number;
};

function emptyUsage(start: Date, end: Date): MemberUsage {
  return {
    contacts: 0,
    groups: 0,
    companies: 0,
    activeSharingRelationships: 0,
    pendingInvitations: 0,
    csvImportsPerMonth: 0,
    vcardImportsPerMonth: 0,
    profilePictures: 0,
    storedImages: 0,
    monthStartsAt: start.toISOString(),
    resetsAt: end.toISOString(),
  };
}

function addCounts<K extends "contacts" | "groups" | "companies" | "activeSharingRelationships" | "pendingInvitations">(
  usage: Record<string, MemberUsage>,
  rows: Array<{ ownerId: string; value: number }>,
  key: K,
) {
  for (const row of rows) {
    const current = usage[row.ownerId];
    if (current) current[key] += Number(row.value ?? 0);
  }
}

export async function getMemberUsageByIds(memberIds: string[], now = new Date()) {
  const uniqueIds = [...new Set(memberIds)];
  if (!uniqueIds.length) return {} as Record<string, MemberUsage>;

  const { start, end } = getUtcMonthWindow(now);
  const usage = Object.fromEntries(uniqueIds.map((id) => [id, emptyUsage(start, end)])) as Record<string, MemberUsage>;
  const [contactCounts, groupCounts, companyCounts, contactShareCounts, groupShareCounts, invitationCounts, imports, profiles, contactImages] = await Promise.all([
    db.select({ ownerId: contacts.ownerId, value: count() }).from(contacts).where(inArray(contacts.ownerId, uniqueIds)).groupBy(contacts.ownerId),
    db.select({ ownerId: groups.ownerId, value: count() }).from(groups).where(inArray(groups.ownerId, uniqueIds)).groupBy(groups.ownerId),
    db.select({ ownerId: companies.ownerId, value: count() }).from(companies).where(inArray(companies.ownerId, uniqueIds)).groupBy(companies.ownerId),
    db.select({ ownerId: contactShares.ownerId, value: count() }).from(contactShares).where(and(inArray(contactShares.ownerId, uniqueIds), or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, now)))).groupBy(contactShares.ownerId),
    db.select({ ownerId: groupShares.ownerId, value: count() }).from(groupShares).where(and(inArray(groupShares.ownerId, uniqueIds), or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, now)))).groupBy(groupShares.ownerId),
    db.select({ ownerId: shareInvitations.ownerId, value: count() }).from(shareInvitations)
      .where(and(inArray(shareInvitations.ownerId, uniqueIds), eq(shareInvitations.status, "pending"), or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, now)))).groupBy(shareInvitations.ownerId),
    db.select({ userId: contactImportEvents.userId, format: contactImportEvents.format, value: count() }).from(contactImportEvents)
      .where(and(inArray(contactImportEvents.userId, uniqueIds), gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end)))
      .groupBy(contactImportEvents.userId, contactImportEvents.format),
    db.select({ id: users.id, avatarKey: users.avatarKey }).from(users).where(inArray(users.id, uniqueIds)),
    db.select({ ownerId: contacts.ownerId, value: count() }).from(contacts).where(and(inArray(contacts.ownerId, uniqueIds), sql`${contacts.imageKey} is not null`)).groupBy(contacts.ownerId),
  ]);

  addCounts(usage, contactCounts, "contacts");
  addCounts(usage, groupCounts, "groups");
  addCounts(usage, companyCounts, "companies");
  addCounts(usage, contactShareCounts, "activeSharingRelationships");
  addCounts(usage, groupShareCounts, "activeSharingRelationships");
  addCounts(usage, invitationCounts, "pendingInvitations");
  for (const row of imports) {
    const current = usage[row.userId];
    if (!current) continue;
    if (row.format === "csv") current.csvImportsPerMonth = Number(row.value ?? 0);
    else current.vcardImportsPerMonth = Number(row.value ?? 0);
  }
  for (const row of profiles) {
    const current = usage[row.id];
    if (current) {
      current.profilePictures = row.avatarKey ? 1 : 0;
      current.storedImages = row.avatarKey ? 1 : 0;
    }
  }
  for (const row of contactImages) {
    const current = usage[row.ownerId];
    if (current) current.storedImages += Number(row.value ?? 0);
  }
  return usage;
}

export async function getAdminSubscriptionMembers(now = new Date()) {
  const [members, plans] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, status: users.status, plan: users.subscriptionPlan }).from(users).orderBy(asc(users.name)).limit(200),
    getPlanDefinitions(),
  ]);
  const usage = await getMemberUsageByIds(members.map((member) => member.id), now);
  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  return members.map((member) => {
    const plan = planById.get(member.plan) ?? planById.get("free")!;
    return { ...member, planName: plan.name, limits: plan.limits, usage: usage[member.id] };
  });
}

export async function getMemberUsage(memberId: string, now = new Date()) {
  const usage = await getMemberUsageByIds([memberId], now);
  const { start, end } = getUtcMonthWindow(now);
  return usage[memberId] ?? emptyUsage(start, end);
}

function usageFlags(usage: MemberUsage, plan: PlanDefinition) {
  const checks = [
    { used: usage.contacts, limit: plan.limits.contacts },
    { used: usage.groups, limit: plan.limits.groups },
    { used: usage.companies, limit: plan.limits.companies },
    { used: usage.activeSharingRelationships, limit: plan.limits.activeSharingRelationships },
    { used: usage.pendingInvitations, limit: plan.limits.pendingInvitations },
  ];
  const atLimit = checks.some(({ used, limit }) => limit > 0 && used >= limit);
  const exceeding = checks.some(({ used, limit }) => used > limit);
  const nearLimit = !atLimit && checks.some(({ used, limit }) => limit > 0 && used >= Math.ceil(limit * 0.8));
  return { atLimit, exceeding, nearLimit };
}

export async function getAdminSubscriptionOverview(now = new Date()) {
  const { start, end } = getUtcMonthWindow(now);
  const [planDefinitions, memberRows, contactTotal, groupTotal, companyTotal, contactShareTotal, groupShareTotal, invitationTotal, csvImportTotal, vcardImportTotal, profileImages, contactImages, importedContactsTotal, exportTotal, backupTotal] = await Promise.all([
    getPlanDefinitions(),
    db.select({ id: users.id, plan: users.subscriptionPlan, status: users.status, avatarKey: users.avatarKey }).from(users),
    db.select({ value: count() }).from(contacts),
    db.select({ value: count() }).from(groups),
    db.select({ value: count() }).from(companies),
    db.select({ value: count() }).from(contactShares).where(or(isNull(contactShares.expiresAt), gt(contactShares.expiresAt, now))),
    db.select({ value: count() }).from(groupShares).where(or(isNull(groupShares.expiresAt), gt(groupShares.expiresAt, now))),
    db.select({ value: count() }).from(shareInvitations).where(and(eq(shareInvitations.status, "pending"), or(isNull(shareInvitations.expiresAt), gt(shareInvitations.expiresAt, now)))),
    db.select({ value: count() }).from(contactImportEvents).where(and(eq(contactImportEvents.format, "csv"), gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end))),
    db.select({ value: count() }).from(contactImportEvents).where(and(eq(contactImportEvents.format, "vcard"), gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end))),
    db.select({ value: count() }).from(users).where(sql`${users.avatarKey} is not null`),
    db.select({ value: count() }).from(contacts).where(sql`${contacts.imageKey} is not null`),
    db.select({ value: sql<number>`coalesce(sum(${contactImportEvents.importedCount}), 0)` }).from(contactImportEvents).where(and(gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end))),
    db.select({ value: count() }).from(activityLogs).where(and(eq(activityLogs.action, "contacts.exported"), gte(activityLogs.createdAt, start), lt(activityLogs.createdAt, end))),
    db.select({ value: count() }).from(activityLogs).where(and(inArray(activityLogs.action, ["backup.exported", "backup.restored"]), gte(activityLogs.createdAt, start), lt(activityLogs.createdAt, end))),
  ]);

  const usageByMember = await getMemberUsageByIds(memberRows.map((member) => member.id), now);
  const planById = new Map(planDefinitions.map((plan) => [plan.id, plan]));
  const planCounts: Record<SubscriptionPlanId, number> = { free: 0, plus: 0, pro: 0 };
  const activePlanCounts: Record<SubscriptionPlanId, number> = { free: 0, plus: 0, pro: 0 };
  const contactsByPlan: Record<SubscriptionPlanId, number> = { free: 0, plus: 0, pro: 0 };
  const planAnalytics: PlanAnalytics[] = planDefinitions.map((plan) => ({
    plan,
    members: 0,
    activeMembers: 0,
    contacts: 0,
    groups: 0,
    companies: 0,
    nearLimit: 0,
    atLimit: 0,
    exceeding: 0,
  }));
  const analyticsByPlan = new Map(planAnalytics.map((entry) => [entry.plan.id, entry]));
  const nearLimits = { contacts: 0, groups: 0, companies: 0 };
  const atLimits = { contacts: 0, groups: 0, companies: 0 };
  const exceedingLimits = { contacts: 0, groups: 0, companies: 0 };

  for (const member of memberRows) {
    const plan = planById.get(member.plan) ?? planById.get("free");
    if (!plan) continue;
    const usage = usageByMember[member.id];
    if (!usage) continue;
    planCounts[member.plan] = (planCounts[member.plan] ?? 0) + 1;
    if (member.status === "active") activePlanCounts[member.plan] = (activePlanCounts[member.plan] ?? 0) + 1;
    contactsByPlan[member.plan] = (contactsByPlan[member.plan] ?? 0) + usage.contacts;
    const analytics = analyticsByPlan.get(plan.id);
    if (analytics) {
      analytics.members += 1;
      if (member.status === "active") analytics.activeMembers += 1;
      analytics.contacts += usage.contacts;
      analytics.groups += usage.groups;
      analytics.companies += usage.companies;
    }
    const flags = usageFlags(usage, plan);
    if (flags.nearLimit) {
      nearLimits.contacts += usage.contacts >= Math.ceil(plan.limits.contacts * 0.8) ? 1 : 0;
      nearLimits.groups += usage.groups >= Math.ceil(plan.limits.groups * 0.8) ? 1 : 0;
      nearLimits.companies += usage.companies >= Math.ceil(plan.limits.companies * 0.8) ? 1 : 0;
      if (analytics) analytics.nearLimit += 1;
    }
    if (flags.atLimit) {
      atLimits.contacts += usage.contacts >= plan.limits.contacts ? 1 : 0;
      atLimits.groups += usage.groups >= plan.limits.groups ? 1 : 0;
      atLimits.companies += usage.companies >= plan.limits.companies ? 1 : 0;
      if (analytics) analytics.atLimit += 1;
    }
    if (flags.exceeding) {
      exceedingLimits.contacts += usage.contacts > plan.limits.contacts ? 1 : 0;
      exceedingLimits.groups += usage.groups > plan.limits.groups ? 1 : 0;
      exceedingLimits.companies += usage.companies > plan.limits.companies ? 1 : 0;
      if (analytics) analytics.exceeding += 1;
    }
  }

  return {
    planDefinitions,
    planCounts,
    activePlanCounts,
    contactsByPlan,
    planAnalytics,
    totals: {
      members: memberRows.length,
      activeMembers: memberRows.filter((member) => member.status === "active").length,
      suspendedMembers: memberRows.filter((member) => member.status === "suspended").length,
      contacts: Number(contactTotal[0]?.value ?? 0),
      groups: Number(groupTotal[0]?.value ?? 0),
      companies: Number(companyTotal[0]?.value ?? 0),
      activeSharingRelationships: Number(contactShareTotal[0]?.value ?? 0) + Number(groupShareTotal[0]?.value ?? 0),
      pendingInvitations: Number(invitationTotal[0]?.value ?? 0),
      csvImportsThisMonth: Number(csvImportTotal[0]?.value ?? 0),
      vcardImportsThisMonth: Number(vcardImportTotal[0]?.value ?? 0),
      importedContactsThisMonth: Number(importedContactsTotal[0]?.value ?? 0),
      exportsThisMonth: Number(exportTotal[0]?.value ?? 0),
      backupsThisMonth: Number(backupTotal[0]?.value ?? 0),
      storedImages: Number(profileImages[0]?.value ?? 0) + Number(contactImages[0]?.value ?? 0),
    },
    nearLimits,
    atLimits,
    exceedingLimits,
    monthStartsAt: start.toISOString(),
    resetsAt: end.toISOString(),
  };
}
