import { and, asc, eq, isNotNull } from "drizzle-orm";
import { Cake, Sparkles } from "lucide-react";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { calculateBirthdayDates } from "@/lib/birthdays";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { BirthdayCalendar } from "@/components/member/birthday-calendar";
import { Alert } from "@/components/ui/alert";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";

export default async function BirthdaysPage() {
  const member = await requireMember();
  const [plan, dashboard, rows] = await Promise.all([
    getPlanDefinition(member.subscriptionPlan),
    loadBirthdayDashboard(member.id),
    db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, birthday: contacts.birthday })
      .from(contacts).where(and(eq(contacts.ownerId, member.id), isNotNull(contacts.birthday))).orderBy(asc(contacts.birthday)),
  ]);
  const birthdays = calculateBirthdayDates(rows.filter((row): row is typeof row & { birthday: string } => Boolean(row.birthday)), dashboard.today);
  return <PageContainer><PageHeader eyebrow="Remember the moments" title="Birthdays" icon={Cake} description="A gentle nudge for the people you care about, based on your local timezone." />{plan.features.birthdayReminders ? <BirthdayCalendar birthdays={birthdays} today={dashboard.today} timezone={dashboard.timezone} /> : <Alert tone="warning" icon={Sparkles} title="Birthday reminders are not available on your current plan">Birthday dates remain stored with your contacts. Existing records are still available to view, edit, export, and delete.</Alert>}</PageContainer>;
}
