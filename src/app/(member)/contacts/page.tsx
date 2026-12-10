import Link from "next/link";
import { Search, Plus, ContactRound, SlidersHorizontal } from "lucide-react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { listContacts } from "@/lib/contacts/repository";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ContactList } from "@/components/member/contact-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { FREE_PLAN_LIMITS } from "@/lib/subscriptions/plans";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; favorite?: string; groupId?: string; page?: string }> }) {
  const member = await requireMember();
  const query = await searchParams;
  const page = Math.max(1, Math.min(1_000_000, Number(query.page) || 1));
  const [result, groupsRows, companyRows, usage] = await Promise.all([
    listContacts({ ownerId: member.id, search: query.q, favorite: query.favorite === "true" ? true : undefined, groupId: query.groupId, page, pageSize: 30 }),
    db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.ownerId, member.id)).orderBy(asc(groups.name)),
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, member.id)).orderBy(asc(companies.name)),
    getMemberUsage(member.id),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const pageHref = (target: number) => {
    const params = new URLSearchParams(); params.set("page", String(target));
    if (query.q) params.set("q", query.q);
    if (query.groupId) params.set("groupId", query.groupId);
    if (query.favorite === "true") params.set("favorite", "true");
    return `/contacts?${params.toString()}`;
  };
  const exportParams = new URLSearchParams();
  if (query.q) exportParams.set("q", query.q);
  if (query.groupId) exportParams.set("groupId", query.groupId);
  if (query.favorite === "true") exportParams.set("favorite", "true");
  const exportHref = `/api/export?format=csv${exportParams.size ? `&${exportParams.toString()}` : ""}`;
  return <PageContainer>
    <PageHeader eyebrow="Your directory" title="Contacts" icon={ContactRound} description={`${usage.contacts} of ${FREE_PLAN_LIMITS.contacts} contacts used · ${result.total} ${result.total === 1 ? "person" : "people"} in this view.`} actions={<><Button asChild variant="secondary"><a href={exportHref}>Export current view</a></Button>{usage.contacts < FREE_PLAN_LIMITS.contacts ? <Button asChild><Link href="/contacts/new"><Plus size={16} /> Add contact</Link></Button> : <Button asChild variant="secondary"><Link href="/plans">View plans</Link></Button>}</>} />
    {usage.contacts >= FREE_PLAN_LIMITS.contacts ? <div className="mb-5"><ResourceLimitNotice resource="contacts" current={usage.contacts} limit={FREE_PLAN_LIMITS.contacts} /></div> : null}
    <Card className="mb-5 p-3 sm:p-4"><form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px_auto_auto]" action="/contacts" method="get">
      <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input name="q" defaultValue={query.q} placeholder="Search names, phones, or emails" className="pl-9" /></div>
      <select name="groupId" defaultValue={query.groupId ?? ""} className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"><option value="">All groups</option>{groupsRows.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select>
      <label className="flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--muted)]"><input name="favorite" type="checkbox" value="true" defaultChecked={query.favorite === "true"} className="size-4 accent-[var(--accent)]" />Favorites</label>
      <Button type="submit" variant="secondary"><SlidersHorizontal size={15} /> Filter</Button>
    </form></Card>
    <ContactList contacts={result.contacts} groups={groupsRows} companies={companyRows} />
    {totalPages > 1 ? <div className="mt-5 flex items-center justify-between text-xs text-[var(--muted)]"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild variant="secondary" size="sm" disabled={page <= 1}><Link href={pageHref(Math.max(1, page - 1))}>Previous</Link></Button><Button asChild variant="secondary" size="sm" disabled={page >= totalPages}><Link href={pageHref(Math.min(totalPages, page + 1))}>Next</Link></Button></div></div> : null}
  </PageContainer>;
}
