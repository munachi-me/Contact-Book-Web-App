import "server-only";
import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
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
import { FREE_PLAN_LIMITS, getUtcMonthWindow, type SubscriptionPlanId } from "@/lib/subscriptions/plans";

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
    db.select({ ownerId: contactShares.ownerId, value: count() }).from(contactShares).where(inArray(contactShares.ownerId, uniqueIds)).groupBy(contactShares.ownerId),
    db.select({ ownerId: groupShares.ownerId, value: count() }).from(groupShares).where(inArray(groupShares.ownerId, uniqueIds)).groupBy(groupShares.ownerId),
    db.select({ ownerId: shareInvitations.ownerId, value: count() }).from(shareInvitations)
      .where(and(inArray(shareInvitations.ownerId, uniqueIds), eq(shareInvitations.status, "pending"))).groupBy(shareInvitations.ownerId),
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

export async function getMemberUsage(memberId: string, now = new Date()) {
  const usage = await getMemberUsageByIds([memberId], now);
  const { start, end } = getUtcMonthWindow(now);
  return usage[memberId] ?? emptyUsage(start, end);
}

export async function getAdminSubscriptionOverview(now = new Date()) {
  const { start, end } = getUtcMonthWindow(now);
  const contactThreshold = Math.ceil(FREE_PLAN_LIMITS.contacts * 0.8);
  const groupThreshold = Math.ceil(FREE_PLAN_LIMITS.groups * 0.8);
  const companyThreshold = Math.ceil(FREE_PLAN_LIMITS.companies * 0.8);

  const [planRows, memberTotal, contactTotal, groupTotal, companyTotal, contactShareTotal, groupShareTotal, invitationTotal, csvImportTotal, vcardImportTotal, nearContacts, nearGroups, nearCompanies, atContacts, atGroups, atCompanies, profileImages, contactImages] = await Promise.all([
    db.select({ plan: users.subscriptionPlan, value: count() }).from(users).groupBy(users.subscriptionPlan),
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(contacts),
    db.select({ value: count() }).from(groups),
    db.select({ value: count() }).from(companies),
    db.select({ value: count() }).from(contactShares),
    db.select({ value: count() }).from(groupShares),
    db.select({ value: count() }).from(shareInvitations).where(eq(shareInvitations.status, "pending")),
    db.select({ value: count() }).from(contactImportEvents).where(and(eq(contactImportEvents.format, "csv"), gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end))),
    db.select({ value: count() }).from(contactImportEvents).where(and(eq(contactImportEvents.format, "vcard"), gte(contactImportEvents.createdAt, start), lt(contactImportEvents.createdAt, end))),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from contacts where contacts.owner_id = ${users.id}) >= ${contactThreshold}`,
    )),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from groups where groups.owner_id = ${users.id}) >= ${groupThreshold}`,
    )),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from companies where companies.owner_id = ${users.id}) >= ${companyThreshold}`,
    )),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from contacts where contacts.owner_id = ${users.id}) >= ${FREE_PLAN_LIMITS.contacts}`,
    )),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from groups where groups.owner_id = ${users.id}) >= ${FREE_PLAN_LIMITS.groups}`,
    )),
    db.select({ value: count() }).from(users).where(and(
      eq(users.subscriptionPlan, "free"),
      sql`(select count(*) from companies where companies.owner_id = ${users.id}) >= ${FREE_PLAN_LIMITS.companies}`,
    )),
    db.select({ value: count() }).from(users).where(sql`${users.avatarKey} is not null`),
    db.select({ value: count() }).from(contacts).where(sql`${contacts.imageKey} is not null`),
  ]);

  const planCounts: Record<SubscriptionPlanId, number> = { free: 0, plus: 0, pro: 0 };
  for (const row of planRows) planCounts[row.plan] = Number(row.value ?? 0);
  return {
    planCounts,
    totals: {
      members: Number(memberTotal[0]?.value ?? 0),
      contacts: Number(contactTotal[0]?.value ?? 0),
      groups: Number(groupTotal[0]?.value ?? 0),
      companies: Number(companyTotal[0]?.value ?? 0),
      activeSharingRelationships: Number(contactShareTotal[0]?.value ?? 0) + Number(groupShareTotal[0]?.value ?? 0),
      pendingInvitations: Number(invitationTotal[0]?.value ?? 0),
      csvImportsThisMonth: Number(csvImportTotal[0]?.value ?? 0),
      vcardImportsThisMonth: Number(vcardImportTotal[0]?.value ?? 0),
      storedImages: Number(profileImages[0]?.value ?? 0) + Number(contactImages[0]?.value ?? 0),
    },
    nearLimits: {
      contacts: Number(nearContacts[0]?.value ?? 0),
      groups: Number(nearGroups[0]?.value ?? 0),
      companies: Number(nearCompanies[0]?.value ?? 0),
    },
    atLimits: {
      contacts: Number(atContacts[0]?.value ?? 0),
      groups: Number(atGroups[0]?.value ?? 0),
      companies: Number(atCompanies[0]?.value ?? 0),
    },
    monthStartsAt: start.toISOString(),
    resetsAt: end.toISOString(),
  };
}
