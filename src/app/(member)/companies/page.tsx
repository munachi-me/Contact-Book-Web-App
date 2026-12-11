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
import { FREE_PLAN_LIMITS } from "@/lib/subscriptions/plans";

export default async function CompaniesPage() {
  const member = await requireMember();
  const rows = await db.select({ id: companies.id, name: companies.name, industry: companies.industry, website: companies.website, city: companies.city, country: companies.country, contactsCount: count(contacts.id) })
    .from(companies).leftJoin(contacts, eq(contacts.companyId, companies.id)).where(eq(companies.ownerId, member.id)).groupBy(companies.id).orderBy(companies.name);
  const atLimit = rows.length >= FREE_PLAN_LIMITS.companies;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Organizations"
        title="Companies"
        description={`${rows.length} of ${FREE_PLAN_LIMITS.companies} companies used. Keep company details in one place and connect them to the people you know.`}
      />
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5">
        <span className="text-[11.5px] font-medium text-ink-soft">Company capacity</span>
        <Progress value={rows.length} max={FREE_PLAN_LIMITS.companies} className="max-w-40 flex-1" label="Companies usage" />
        <span className="tabular text-[11px] text-ink-muted">{rows.length}/{FREE_PLAN_LIMITS.companies}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <CompaniesManager rows={rows} />
        </div>
        {atLimit ? <ResourceLimitNotice resource="companies" current={rows.length} limit={FREE_PLAN_LIMITS.companies} /> : <CompanyForm />}
      </div>
    </PageContainer>
  );
}
