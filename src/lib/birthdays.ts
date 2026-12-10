import "server-only";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { contacts, notifications, userPreferences, users } from "@/db/schema";
import { calculateBirthdayDates, todayInTimezone, type BirthdayContact } from "@/lib/birthday-utils";

export { calculateBirthdayDates } from "@/lib/birthday-utils";

export async function loadBirthdayDashboard(userId: string) {
  const [member] = await db.select({ timezone: users.timezone }).from(users).where(eq(users.id, userId)).limit(1);
  const [preferences] = await db.select({ timezone: userPreferences.timezone, reminderDays: userPreferences.birthdayReminderDays, inAppNotifications: userPreferences.inAppNotifications })
    .from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  const timezone = preferences?.timezone || member?.timezone || "UTC";
  const reminderDays = preferences?.reminderDays ?? [0, 1, 3, 7];
  const today = todayInTimezone(timezone);
  const birthdayRows = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, birthday: contacts.birthday })
    .from(contacts).where(and(eq(contacts.ownerId, userId), isNotNull(contacts.birthday))).orderBy(asc(contacts.birthday));
  const birthdays = calculateBirthdayDates(birthdayRows.filter((row): row is BirthdayContact & { birthday: string } => Boolean(row.birthday)), today);
  if (preferences?.inAppNotifications !== false) {
    const due = birthdays.flatMap((contact) => reminderDays.filter((day) => contact.daysUntil === day).map((day) => ({ contact, day })));
    if (due.length) {
      await db.insert(notifications).values(due.map(({ contact, day }) => ({
        userId,
        type: "birthday" as const,
        title: contact.daysUntil === 0 ? "Birthday today" : "Birthday coming up",
        body: contact.daysUntil === 0
          ? `${contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")} has a birthday today.`
          : `${contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")} has a birthday in ${contact.daysUntil} day${contact.daysUntil === 1 ? "" : "s"}.`,
        resourceId: contact.id,
        reminderKey: `${contact.id}:${contact.date}:${day}`,
      }))).onConflictDoNothing();
    }
  }
  return {
    timezone,
    today,
    todayBirthdays: birthdays.filter((contact) => contact.daysUntil === 0),
    upcomingBirthdays: birthdays.filter((contact) => contact.daysUntil > 0 && contact.daysUntil <= 30),
  };
}
