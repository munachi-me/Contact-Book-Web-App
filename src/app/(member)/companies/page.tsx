import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, ContactRound } from "lucide-react";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CompanyForm } from "@/components/member/company-form";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { FREE_PLAN_LIMITS } from "@/lib/subscriptions/plans";

export default async function CompaniesPage() {
  const member = await requireMember();
  const rows = await db.select({ id: companies.id, name: companies.name, industry: companies.industry, website: companies.website, city: companies.city, country: companies.country, contactsCount: count(contacts.id) })
    .from(companies).leftJoin(contacts, eq(contacts.companyId, companies.id)).where(eq(companies.ownerId, member.id)).groupBy(companies.id).orderBy(companies.name);
  return <PageContainer><PageHeader eyebrow="Organizations" title="Companies" icon={BriefcaseBusiness} description="Keep company details in one place and connect them to the people you know." /><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"><div>{rows.length ? <div className="grid gap-3 sm:grid-cols-2">{rows.map((company) => <Link key={company.id} href={`/companies/${company.id}`} className="group"><Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]"><div className="flex items-start justify-between"><span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><BriefcaseBusiness size={18} /></span><ArrowUpRight size={15} className="text-[var(--muted)] group-hover:text-[var(--accent)]" /></div><h2 className="mt-4 text-sm font-semibold">{company.name}</h2><p className="mt-1 text-xs text-[var(--muted)]">{company.industry || "Organization"}{company.city ? ` · ${company.city}` : ""}{company.country ? `, ${company.country}` : ""}</p><div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3 text-[10px] text-[var(--muted)]"><ContactRound size={13} />{company.contactsCount} {company.contactsCount === 1 ? "contact" : "contacts"}</div></Card></Link>)}</div> : <EmptyState icon={BriefcaseBusiness} title="No companies yet" description="Create a company record and associate contacts with it." />}</div>{rows.length >= FREE_PLAN_LIMITS.companies ? <ResourceLimitNotice resource="companies" current={rows.length} limit={FREE_PLAN_LIMITS.companies} /> : <CompanyForm />}</div></PageContainer>;
}
