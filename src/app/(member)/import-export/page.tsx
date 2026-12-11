import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { FileInput } from "lucide-react";
import { db } from "@/db";
import { companies, contactImportEvents, groups } from "@/db/schema";
import { desc } from "drizzle-orm";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ImportExportPanel } from "@/components/member/import-export-panel";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { listCustomFields } from "@/lib/contacts/custom-fields";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Import & export" };

export default async function ImportExportPage() {
  const member = await requireMember();
  const [companyOptions, groupOptions, usage, customFields, importHistory] = await Promise.all([
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, member.id)).orderBy(asc(companies.name)),
    db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.ownerId, member.id)).orderBy(asc(groups.name)),
    getMemberUsage(member.id),
    listCustomFields(member.id),
    db.select().from(contactImportEvents).where(eq(contactImportEvents.userId, member.id)).orderBy(desc(contactImportEvents.createdAt)).limit(8),
  ]);
  const plan = await getPlanDefinition(member.subscriptionPlan);
  return <PageContainer><PageHeader eyebrow="Your data" title="Import & export" icon={FileInput} description="Move contacts in or out of your personal workspace in a few careful steps." /><ImportExportPanel companyOptions={companyOptions} groups={groupOptions} usage={usage} plan={plan} customFields={customFields} />
      <Panel title="Import history" description="Successful imports recorded against your monthly limits." className="mt-4" bodyClassName="divide-y divide-line">
        {importHistory.length ? importHistory.map((event) => (
          <div key={event.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[11px]">
            <Badge variant="outline">{event.format === "csv" ? "CSV" : "vCard"}</Badge>
            <span className="min-w-0 flex-1 truncate text-ink-soft">{event.fileName || "Imported file"}</span>
            <span className="text-ink-muted">{event.importedCount} imported</span>
            <span className="text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(event.createdAt)}</span>
          </div>
        )) : <p className="px-4 py-6 text-center text-[11px] text-ink-muted">No imports yet.</p>}
      </Panel></PageContainer>;
}
