import { redirect } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { UserShell } from "@/components/user/user-shell";
import { ThemeSync } from "@/components/theme-provider";
import { db } from "@/db";
import { notifications, userPreferences } from "@/db/schema";
import { getCurrentUser } from "@/lib/user-session";
import { getUserUsage } from "@/lib/subscriptions/usage";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";

export const dynamic = "force-dynamic";

export default async function UserLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  const [preferencesRows, unreadRows, usage] = await Promise.all([
    db.select({ theme: userPreferences.theme }).from(userPreferences).where(eq(userPreferences.userId, current.user.id)).limit(1),
    db.select({ value: count() }).from(notifications).where(and(eq(notifications.userId, current.user.id), isNull(notifications.readAt))),
    getUserUsage(current.user.id),
  ]);
  const plan = await getPlanDefinition(current.user.subscriptionPlan);
  const preferences = preferencesRows[0];
  const theme = preferences?.theme === "dark" || preferences?.theme === "light" || preferences?.theme === "system" ? preferences.theme : "system";
  return (
    <>
      <ThemeSync theme={theme} />
      <UserShell
        name={current.user.name}
        email={current.user.email}
        hasAvatar={Boolean(current.user.avatarKey)}
        notificationCount={Number(unreadRows[0]?.value ?? 0)}
        plan={plan}
        usage={{
          contacts: usage.contacts,
          groups: usage.groups,
          companies: usage.companies,
          activeSharingRelationships: usage.activeSharingRelationships,
          pendingInvitations: usage.pendingInvitations,
          csvImportsPerMonth: usage.csvImportsPerMonth,
          vcardImportsPerMonth: usage.vcardImportsPerMonth,
          storedImages: usage.storedImages,
        }}
      >
        {children}
      </UserShell>
    </>
  );
}
