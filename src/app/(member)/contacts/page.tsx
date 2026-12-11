import Link from "next/link";
import { Download, Plus, Search, SlidersHorizontal } from "lucide-react";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, contactLabels, contacts, groups, savedContactViews } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { listContacts } from "@/lib/contacts/repository";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ContactList } from "@/components/member/contact-list";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { SavedViews } from "@/components/member/saved-views";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; favorite?: string; groupId?: string; companyId?: string; sort?: string; page?: string; label?: string; birthdayMonth?: string; missing?: string; hasReminder?: string; updatedWithin?: string }>;
}) {
  const member = await requireMember();
  const query = await searchParams;
  const page = Math.max(1, Math.min(1_000_000, Number(query.page) || 1));
  const sort = query.sort === "recent" || query.sort === "added" || query.sort === "favorites" ? query.sort : "name";
  const birthdayMonth = query.birthdayMonth ? Number(query.birthdayMonth) : undefined;
  const missing = query.missing === "email" || query.missing === "phone" || query.missing === "company" || query.missing === "any" ? query.missing : undefined;
  const updatedWithin = query.updatedWithin === "7" ? 7 : query.updatedWithin === "30" ? 30 : query.updatedWithin === "90" ? 90 : undefined;
  const hasReminder = query.hasReminder === "true" ? true : undefined;
  const [result, groupsRows, companyRows, usage, savedViews, labelRows] = await Promise.all([
    listContacts({ ownerId: member.id, search: query.q, favorite: query.favorite === "true" ? true : undefined, groupId: query.groupId, companyId: query.companyId, sort, page, pageSize: 30, label: query.label, birthdayMonth, missing, hasReminder, updatedWithin }),
    db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.ownerId, member.id)).orderBy(asc(groups.name)),
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, member.id)).orderBy(asc(companies.name)),
    getMemberUsage(member.id),
    db.select().from(savedContactViews).where(eq(savedContactViews.ownerId, member.id)).orderBy(desc(savedContactViews.isPinned), asc(savedContactViews.name)),
    db.selectDistinct({ label: contactLabels.label }).from(contactLabels).innerJoin(contacts, eq(contacts.id, contactLabels.contactId)).where(eq(contacts.ownerId, member.id)).orderBy(asc(contactLabels.label)),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    params.set("page", String(target));
    if (query.q) params.set("q", query.q);
    if (query.groupId) params.set("groupId", query.groupId);
    if (query.companyId) params.set("companyId", query.companyId);
    if (query.favorite === "true") params.set("favorite", "true");
    if (sort !== "name") params.set("sort", sort);
    if (query.label) params.set("label", query.label);
    if (birthdayMonth) params.set("birthdayMonth", String(birthdayMonth));
    if (missing) params.set("missing", missing);
    if (hasReminder) params.set("hasReminder", "true");
    if (updatedWithin) params.set("updatedWithin", String(updatedWithin));
    return `/contacts?${params.toString()}`;
  };
  const exportParams = new URLSearchParams();
  if (query.q) exportParams.set("q", query.q);
  if (query.groupId) exportParams.set("groupId", query.groupId);
  if (query.companyId) exportParams.set("companyId", query.companyId);
  if (query.favorite === "true") exportParams.set("favorite", "true");
  if (query.label) exportParams.set("label", query.label);
  if (birthdayMonth) exportParams.set("birthdayMonth", String(birthdayMonth));
  if (missing) exportParams.set("missing", missing);
  if (hasReminder) exportParams.set("hasReminder", "true");
  if (updatedWithin) exportParams.set("updatedWithin", String(updatedWithin));
  const exportHref = `/api/export?format=csv${exportParams.size ? `&${exportParams.toString()}` : ""}`;
  const plan = await getPlanDefinition(member.subscriptionPlan);
  const atLimit = usage.contacts >= plan.limits.contacts;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Your directory"
        title="Contacts"
        description={`${result.total} ${result.total === 1 ? "person" : "people"} in this view · ${usage.contacts} of ${plan.limits.contacts} contacts used.`}
        actions={
          <>
            <Button asChild variant="secondary" size="sm"><a href={exportHref}><Download size={14} /> Export</a></Button>
            {atLimit ? (
              <Button asChild variant="secondary" size="sm"><Link href="/settings/plan">View plans</Link></Button>
            ) : (
              <Button asChild size="sm"><Link href="/contacts/new"><Plus size={14} /> Add contact</Link></Button>
            )}
          </>
        }
      />

      {atLimit ? <div className="mb-4"><ResourceLimitNotice resource="contacts" current={usage.contacts} limit={plan.limits.contacts} planName={plan.name} /></div> : null}

      <SavedViews views={savedViews} currentFilters={{ q: query.q ?? "", groupId: query.groupId ?? "", companyId: query.companyId ?? "", favorite: query.favorite === "true", sort, label: query.label ?? "", birthdayMonth: birthdayMonth ?? "", missing: missing ?? "", hasReminder: hasReminder ?? false, updatedWithin: updatedWithin ?? "" }} />

      <Card className="mb-4 p-2.5">
        <form className="grid gap-2 md:grid-cols-[minmax(0,1fr)_150px_150px_150px_auto]" action="/contacts" method="get">
          <div className="relative">
            <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <Input name="q" defaultValue={query.q} placeholder="Search names, phones, or emails" className="pl-8" aria-label="Search contacts" />
          </div>
          <Select name="groupId" defaultValue={query.groupId ?? ""} aria-label="Filter by group">
            <option value="">All groups</option>
            {groupsRows.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </Select>
          <Select name="companyId" defaultValue={query.companyId ?? ""} aria-label="Filter by company">
            <option value="">All companies</option>
            {companyRows.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </Select>
          <Select name="sort" defaultValue={sort} aria-label="Sort contacts">
            <option value="name">Name A–Z</option>
            <option value="recent">Recently updated</option>
            <option value="added">Recently added</option>
            <option value="favorites">Favorites first</option>
          </Select>
          <div className="flex gap-2">
            <label className="flex h-9 flex-1 items-center gap-2 whitespace-nowrap rounded-md border border-line bg-surface px-2.5 text-[11.5px] text-ink-muted md:flex-none">
              <input name="favorite" type="checkbox" value="true" defaultChecked={query.favorite === "true"} className="size-3.5 accent-[var(--brand-ink)]" />
              Favorites
            </label>
            <Button type="submit" variant="secondary"><SlidersHorizontal size={14} /> Filter</Button>
          </div>
          <div className="grid gap-2 border-t border-line pt-2 md:col-span-5 md:grid-cols-5">
            <Select name="label" defaultValue={query.label ?? ""} aria-label="Filter by label">
              <option value="">All labels</option>
              {labelRows.map((row) => <option key={row.label} value={row.label}>{row.label}</option>)}
            </Select>
            <Select name="birthdayMonth" defaultValue={query.birthdayMonth ?? ""} aria-label="Filter by birthday month">
              <option value="">Any birthday</option>
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => <option key={month} value={month}>{new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(Date.UTC(2024, month - 1, 1)))}</option>)}
            </Select>
            <Select name="missing" defaultValue={query.missing ?? ""} aria-label="Filter by missing information">
              <option value="">Complete and incomplete</option>
              <option value="email">Missing email</option>
              <option value="phone">Missing phone</option>
              <option value="company">Missing company</option>
              <option value="any">Missing any detail</option>
            </Select>
            <Select name="updatedWithin" defaultValue={query.updatedWithin ?? ""} aria-label="Filter by recent updates">
              <option value="">Any update date</option>
              <option value="7">Updated in 7 days</option>
              <option value="30">Updated in 30 days</option>
              <option value="90">Updated in 90 days</option>
            </Select>
            <label className="flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[11px] text-ink-muted">
              <input name="hasReminder" type="checkbox" value="true" defaultChecked={query.hasReminder === "true"} className="size-3.5 accent-[var(--brand-ink)]" />
              Has follow-up
            </label>
          </div>
        </form>
      </Card>

      <ContactList contacts={result.contacts} groups={groupsRows} companies={companyRows} />

      {totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-between text-[11.5px] text-ink-muted">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 ? <Button asChild variant="secondary" size="sm"><Link href={pageHref(page - 1)}>Previous</Link></Button> : <Button variant="secondary" size="sm" disabled>Previous</Button>}
            {page < totalPages ? <Button asChild variant="secondary" size="sm"><Link href={pageHref(page + 1)}>Next</Link></Button> : <Button variant="secondary" size="sm" disabled>Next</Button>}
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
}
