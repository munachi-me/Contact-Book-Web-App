import { redirect } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { MemberSidebar } from "@/components/app-sidebar";
import { MemberTopbar } from "@/components/member/member-topbar";
import { ThemeSync } from "@/components/theme-provider";
import { db } from "@/db";
import { notifications, userPreferences } from "@/db/schema";
import { getCurrentMember } from "@/lib/member-session";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const current = await getCurrentMember();
  if (!current) redirect("/login");
  const [preferencesRows, unreadRows] = await Promise.all([
    db.select({ theme: userPreferences.theme }).from(userPreferences).where(eq(userPreferences.userId, current.member.id)).limit(1),
    db.select({ value: count() }).from(notifications).where(and(eq(notifications.userId, current.member.id), isNull(notifications.readAt))),
  ]);
  const preferences = preferencesRows[0];
  const theme = preferences?.theme === "dark" || preferences?.theme === "light" || preferences?.theme === "system" ? preferences.theme : "system";
  return (
    <div className="app-shell">
      <ThemeSync theme={theme} />
      <MemberSidebar name={current.member.name} email={current.member.email} hasAvatar={Boolean(current.member.avatarKey)} />
      <div className="app-main">
        <MemberTopbar
          name={current.member.name}
          email={current.member.email}
          hasAvatar={Boolean(current.member.avatarKey)}
          notificationCount={Number(unreadRows[0]?.value ?? 0)}
        />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
