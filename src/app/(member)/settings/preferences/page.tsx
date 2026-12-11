import type { Metadata } from "next";
import { Palette } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { PreferencesSettingsForm } from "@/components/member/settings-forms";

export const metadata: Metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  const member = await requireMember();
  const [stored] = await db.select().from(userPreferences).where(eq(userPreferences.userId, member.id)).limit(1);
  const initial = {
    theme: (stored?.theme === "light" || stored?.theme === "dark" ? stored.theme : "system") as "light" | "dark" | "system",
    timezone: stored?.timezone || member.timezone || "UTC",
    birthdayReminderDays: stored?.birthdayReminderDays ?? [0, 1, 3, 7],
    inAppNotifications: stored?.inAppNotifications ?? true,
  };
  return <PageContainer><PageHeader eyebrow="Your account" title="Preferences" icon={Palette} description="Tune your workspace to your day and your local time." /><div className="mx-auto max-w-2xl"><PreferencesSettingsForm initial={initial} /></div></PageContainer>;
}
