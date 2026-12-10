import { desc, eq } from "drizzle-orm";
import { Bell } from "lucide-react";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { NotificationList } from "@/components/member/notification-list";

export default async function NotificationsPage() {
  const member = await requireMember();
  await loadBirthdayDashboard(member.id);
  const rows = await db.select().from(notifications).where(eq(notifications.userId, member.id)).orderBy(desc(notifications.createdAt)).limit(50);
  return <PageContainer><PageHeader eyebrow="Your updates" title="Notifications" icon={Bell} description="In-app reminders and updates. No notifications are sent by email." /><NotificationList notifications={rows} /></PageContainer>;
}
