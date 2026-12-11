import { redirect } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { MemberShell } from "@/components/member/member-shell";
import { ThemeSync } from "@/components/theme-provider";
import { db } from "@/db";
import { notifications, userPreferences } from "@/db/schema";
import { getCurrentMember } from "@/lib/member-session";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const current = await getCurrentMember();
  if (!current) redirect("/login");
  const [preferencesRows, unreadRows, usage] = await Promise.all([
    db.select({ theme: userPreferences.theme }).from(userPreferences).where(eq(userPreferences.userId, current.member.id)).limit(1),
    db.select({ value: count() }).from(notifications).where(and(eq(notifications.userId, current.member.id), isNull(notifications.readAt))),
    getMemberUsage(current.member.id),
  ]);
  const plan = await getPlanDefinition(current.member.subscriptionPlan);
  const preferences = preferencesRows[0];
  const theme = preferences?.theme === "dark" || preferences?.theme === "light" || preferences?.theme === "system" ? preferences.theme : "system";
  return (
    <>
      <ThemeSync theme={theme} />
      <MemberShell
        name={current.member.name}
        email={current.member.email}
        hasAvatar={Boolean(current.member.avatarKey)}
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
      </MemberShell>
    </>
  );
}
