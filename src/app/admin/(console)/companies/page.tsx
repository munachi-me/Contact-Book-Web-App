import Link from "next/link";
import type { Metadata } from "next";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { BriefcaseBusiness, Plus } from "lucide-react";
import { db } from "@/db";
import { companies, contacts, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "All companies · Admin" };
const PAGE_SIZE = 25;

export default async function AdminCompaniesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requireAdminPage(); const query = await searchParams; const page = Math.max(1, Math.min(1_000_000, Number(query.page) || 1)); const search = query.q?.trim().slice(0, 120);
  const where = search ? or(ilike(companies.name, `%${search}%`), ilike(companies.industry, `%${search}%`), ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined;
  const [total, rows] = await Promise.all([
    db.select({ value: count() }).from(companies).innerJoin(users, eq(users.id, companies.ownerId)).where(where),
    db.select({ id: companies.id, ownerId: companies.ownerId, name: companies.name, industry: companies.industry, website: companies.website, city: companies.city, country: companies.country, createdAt: companies.createdAt, memberName: users.name, memberEmail: users.email, contactsCount: count(contacts.id) }).from(companies).innerJoin(users, eq(users.id, companies.ownerId)).leftJoin(contacts, eq(contacts.companyId, companies.id)).where(where).groupBy(companies.id, users.id).orderBy(desc(companies.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
  ]);
  const totalCount = Number(total[0]?.value ?? 0); const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  await recordAdminAction({ adminUsername: admin.username, action: "companies.admin_list_viewed", resourceType: "company_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
  const pageHref = (target: number) => `/admin/companies?page=${target}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
  return <PageContainer><PageHeader eyebrow="Cross-member records" title="Companies" icon={BriefcaseBusiness} description="Manage organization records associated with member-owned contacts." actions={<Button asChild><Link href="/admin/companies/new"><Plus size={15} /> Add company</Link></Button>} /><Card className="mb-4 p-4"><form action="/admin/companies" method="get" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><Input name="q" defaultValue={search} placeholder="Search company or member" /><Button type="submit" variant="secondary">Search</Button></form></Card><Card className="overflow-hidden"><div className="table-scroll"><table className="w-full text-left"><thead><tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase text-[var(--muted)]"><th className="px-4 py-3">Company</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Contacts</th><th className="px-4 py-3">Location</th><th className="px-4 py-3" /></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((company) => <tr key={company.id} className="hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><Link href={`/admin/companies/${company.id}`} className="text-xs font-semibold hover:text-[var(--accent)]">{company.name}</Link><p className="mt-1 text-[10px] text-[var(--muted)]">{company.industry || "Organization"}</p></td><td className="px-4 py-3"><Link href={`/admin/members/${company.ownerId}?section=companies`} className="block text-xs font-medium hover:text-[var(--accent)]">{company.memberName}</Link><span className="text-[10px] text-[var(--muted)]">{company.memberEmail}</span></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{company.contactsCount}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{[company.city, company.country].filter(Boolean).join(", ") || "—"}</td><td className="px-4 py-3 text-right"><Link href={`/admin/companies/${company.id}`} className="text-xs font-semibold text-[var(--accent)]">Manage</Link></td></tr>)}{!rows.length ? <tr><td colSpan={5} className="p-10 text-center text-sm text-[var(--muted)]">No companies found.</td></tr> : null}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]"><span>{totalCount} companies · page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild size="sm" variant="secondary" disabled={page <= 1}><Link href={pageHref(Math.max(1, page - 1))}>Previous</Link></Button><Button asChild size="sm" variant="secondary" disabled={page >= totalPages}><Link href={pageHref(Math.min(totalPages, page + 1))}>Next</Link></Button></div></div></Card></PageContainer>;
}
