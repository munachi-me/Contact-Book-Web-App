import { count, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLogs, companies, contactShares, contacts, groupShares, groups, shareInvitations, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { toApiError } from "@/lib/http";
import { getAdminSubscriptionOverview } from "@/lib/subscriptions/usage";

export async function GET() {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const [userCount, active, suspended, contactCount, groupCount, companyCount, contactShareCount, groupShareCount, invitationCount, recentUsers, recentActions] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(users).where(eq(users.status, "active")),
      db.select({ value: count() }).from(users).where(eq(users.status, "suspended")),
      db.select({ value: count() }).from(contacts),
      db.select({ value: count() }).from(groups),
      db.select({ value: count() }).from(companies),
      db.select({ value: count() }).from(contactShares),
      db.select({ value: count() }).from(groupShares),
      db.select({ value: count() }).from(shareInvitations).where(eq(shareInvitations.status, "pending")),
      db.select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt, status: users.status }).from(users).orderBy(desc(users.createdAt)).limit(6),
      db.select().from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(8),
    ]);
    const subscriptionOverview = await getAdminSubscriptionOverview();
    return NextResponse.json({
      subscriptions: subscriptionOverview,
      stats: {
        users: Number(userCount[0]?.value ?? 0), activeUsers: Number(active[0]?.value ?? 0), suspendedUsers: Number(suspended[0]?.value ?? 0),
        contacts: Number(contactCount[0]?.value ?? 0), groups: Number(groupCount[0]?.value ?? 0), companies: Number(companyCount[0]?.value ?? 0),
        sharingRelationships: Number(contactShareCount[0]?.value ?? 0) + Number(groupShareCount[0]?.value ?? 0),
        pendingInvitations: Number(invitationCount[0]?.value ?? 0),
      },
      recentUsers,
      recentActions,
    });
  } catch (error) {
    return toApiError(error);
  }
}
