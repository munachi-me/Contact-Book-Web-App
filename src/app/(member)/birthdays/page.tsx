import { and, asc, eq, isNotNull } from "drizzle-orm";
import { Cake } from "lucide-react";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { calculateBirthdayDates } from "@/lib/birthdays";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { BirthdayCalendar } from "@/components/member/birthday-calendar";

export default async function BirthdaysPage() {
  const member = await requireMember();
  const [dashboard, rows] = await Promise.all([
    loadBirthdayDashboard(member.id),
    db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, birthday: contacts.birthday })
      .from(contacts).where(and(eq(contacts.ownerId, member.id), isNotNull(contacts.birthday))).orderBy(asc(contacts.birthday)),
  ]);
  const birthdays = calculateBirthdayDates(rows.filter((row): row is typeof row & { birthday: string } => Boolean(row.birthday)), dashboard.today);
  return <PageContainer><PageHeader eyebrow="Remember the moments" title="Birthdays" icon={Cake} description="A gentle nudge for the people you care about, based on your local timezone." /><BirthdayCalendar birthdays={birthdays} today={dashboard.today} timezone={dashboard.timezone} /></PageContainer>;
}
