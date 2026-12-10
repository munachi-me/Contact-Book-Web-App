import { desc, eq } from "drizzle-orm";
import { Activity } from "lucide-react";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ActivityList } from "@/components/member/activity-list";

export default async function ActivityPage() {
  const member = await requireMember();
  const entries = await db.select().from(activityLogs).where(eq(activityLogs.userId, member.id)).orderBy(desc(activityLogs.createdAt)).limit(50);
  return <PageContainer><PageHeader eyebrow="Your workspace" title="Activity" icon={Activity} description="A record of updates in your personal contact book." /><ActivityList entries={entries} /></PageContainer>;
}
