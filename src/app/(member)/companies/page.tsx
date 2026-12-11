import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, ContactRound, Globe2 } from "lucide-react";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { CompanyForm } from "@/components/member/company-form";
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
          {rows.length ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {rows.map((company) => (
                <Link key={company.id} href={`/companies/${company.id}`} className="group">
                  <Card className="h-full p-4 transition-colors group-hover:border-line-strong">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-surface-2 text-brand"><BriefcaseBusiness size={16} /></span>
                      <ArrowUpRight size={14} className="text-ink-muted transition group-hover:text-brand" />
                    </div>
                    <h2 className="mt-3 truncate text-[13px] font-semibold text-ink">{company.name}</h2>
                    <p className="mt-0.5 truncate text-[11.5px] text-ink-muted">{company.industry || "Organization"}{company.city ? ` · ${company.city}` : ""}{company.country ? `, ${company.country}` : ""}</p>
                    {company.website ? <p className="mt-1 flex items-center gap-1 truncate text-[10.5px] text-brand"><Globe2 size={10} />{company.website.replace(/^https?:\/\//, "")}</p> : null}
                    <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[10.5px] text-ink-muted"><ContactRound size={12} />{company.contactsCount} {company.contactsCount === 1 ? "contact" : "contacts"}</div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={BriefcaseBusiness} title="No companies yet" description="Create a company record and associate contacts with it." />
          )}
        </div>
        {atLimit ? <ResourceLimitNotice resource="companies" current={rows.length} limit={FREE_PLAN_LIMITS.companies} /> : <CompanyForm />}
      </div>
    </PageContainer>
  );
}
