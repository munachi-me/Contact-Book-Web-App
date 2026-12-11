import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { CompanyForm } from "@/components/member/company-form";
import { CompaniesManager } from "@/components/member/companies-manager";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { Alert } from "@/components/ui/alert";
import { Sparkles } from "lucide-react";

export default async function CompaniesPage() {
  const member = await requireMember();
  const rows = await db.select({ id: companies.id, name: companies.name, industry: companies.industry, website: companies.website, city: companies.city, country: companies.country, contactsCount: count(contacts.id) })
    .from(companies).leftJoin(contacts, eq(contacts.companyId, companies.id)).where(eq(companies.ownerId, member.id)).groupBy(companies.id).orderBy(companies.name);
  const plan = await getPlanDefinition(member.subscriptionPlan);
  const atLimit = rows.length >= plan.limits.companies;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Organizations"
        title="Companies"
        description={`${rows.length} of ${plan.limits.companies} companies used. Keep company details in one place and connect them to the people you know.`}
      />
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5">
        <span className="text-[11.5px] font-medium text-ink-soft">Company capacity</span>
        <Progress value={rows.length} max={Math.max(1, plan.limits.companies)} className="max-w-40 flex-1" label="Companies usage" />
        <span className="tabular text-[11px] text-ink-muted">{rows.length}/{plan.limits.companies}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <CompaniesManager rows={rows} />
        </div>
        {!plan.features.companyManagement ? <Alert tone="warning" icon={Sparkles} title="Companies are not available on your current plan">Your existing company records remain accessible. Company creation is disabled by the current plan configuration.</Alert> : atLimit ? <ResourceLimitNotice resource="companies" current={rows.length} limit={plan.limits.companies} planName={plan.name} /> : <CompanyForm />}
      </div>
    </PageContainer>
  );
}
