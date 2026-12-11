import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { FileInput } from "lucide-react";
import { db } from "@/db";
import { companies, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ImportExportPanel } from "@/components/member/import-export-panel";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";

export const metadata: Metadata = { title: "Import & export" };

export default async function ImportExportPage() {
  const member = await requireMember();
  const [companyOptions, groupOptions, usage] = await Promise.all([
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, member.id)).orderBy(asc(companies.name)),
    db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.ownerId, member.id)).orderBy(asc(groups.name)),
    getMemberUsage(member.id),
  ]);
  const plan = await getPlanDefinition(member.subscriptionPlan);
  return <PageContainer><PageHeader eyebrow="Your data" title="Import & export" icon={FileInput} description="Move contacts in or out of your personal workspace in a few careful steps." /><ImportExportPanel companyOptions={companyOptions} groups={groupOptions} usage={usage} plan={plan} /></PageContainer>;
}
