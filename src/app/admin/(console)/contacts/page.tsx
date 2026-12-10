import Link from "next/link";
import type { Metadata } from "next";
import { count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { ContactRound, Plus, Search } from "lucide-react";
import { db } from "@/db";
import { contacts, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "All contacts · Admin" };
const PAGE_SIZE = 25;

export default async function AdminContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requireAdminPage();
  const query = await searchParams;
  const page = Math.max(1, Math.min(1_000_000, Number(query.page) || 1));
  const search = query.q?.trim().slice(0, 120);
  const pattern = search ? `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%` : undefined;
  const where = pattern ? or(ilike(contacts.firstName, pattern), ilike(contacts.middleName, pattern), ilike(contacts.lastName, pattern), ilike(contacts.displayName, pattern), ilike(users.name, pattern), ilike(users.email, pattern), sql`${contacts.id} in (select contact_id from contact_emails where value ilike ${pattern})`, sql`${contacts.id} in (select contact_id from contact_phones where value ilike ${pattern})`) : undefined;
  const [total, rows] = await Promise.all([
    db.select({ value: count() }).from(contacts).innerJoin(users, eq(users.id, contacts.ownerId)).where(where),
    db.select({ id: contacts.id, ownerId: contacts.ownerId, firstName: contacts.firstName, middleName: contacts.middleName, lastName: contacts.lastName, displayName: contacts.displayName, jobTitle: contacts.jobTitle, birthday: contacts.birthday, isFavorite: contacts.isFavorite, createdAt: contacts.createdAt, memberName: users.name, memberEmail: users.email }).from(contacts).innerJoin(users, eq(users.id, contacts.ownerId)).where(where).orderBy(desc(contacts.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
  ]);
  const totalCount = Number(total[0]?.value ?? 0);
  await recordAdminAction({ adminUsername: admin.username, action: "contacts.admin_list_viewed", resourceType: "contact_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const pageUrl = (nextPage: number) => `/admin/contacts?page=${nextPage}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
  return <PageContainer><PageHeader eyebrow="Cross-member records" title="Contacts" icon={ContactRound} description="Search and manage member-owned contact records. Detail access is logged and all actions preserve ownership." actions={<Button asChild><Link href="/admin/contacts/new"><Plus size={15} /> Add contact</Link></Button>} />
    <Card className="mb-4 p-4"><form action="/admin/contacts" method="get" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input name="q" defaultValue={search} placeholder="Search contacts or member" className="pl-9" /></div><Button type="submit" variant="secondary">Search</Button></form></Card>
    <Card className="overflow-hidden"><div className="table-scroll"><table className="w-full text-left"><thead><tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase text-[var(--muted)]"><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Birthday</th><th className="px-4 py-3">Added</th><th className="px-4 py-3" /></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((contact) => <tr key={contact.id} className="hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><Link href={`/admin/contacts/${contact.id}`} className="text-xs font-semibold hover:text-[var(--accent)]">{contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ")}</Link><p className="mt-1 text-[10px] text-[var(--muted)]">{contact.jobTitle || "Contact"}{contact.isFavorite ? " · Favorite" : ""}</p></td><td className="px-4 py-3"><Link href={`/admin/members/${contact.ownerId}`} className="block text-xs font-medium hover:text-[var(--accent)]">{contact.memberName}</Link><span className="text-[10px] text-[var(--muted)]">{contact.memberEmail}</span></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.birthday || "—"}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(contact.createdAt)}</td><td className="px-4 py-3 text-right"><Link className="text-xs font-semibold text-[var(--accent)]" href={`/admin/contacts/${contact.id}`}>Open</Link></td></tr>)}{!rows.length ? <tr><td colSpan={5} className="p-10 text-center text-sm text-[var(--muted)]">No contacts found.</td></tr> : null}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]"><span>{totalCount} contact{totalCount === 1 ? "" : "s"} · page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild size="sm" variant="secondary" disabled={page <= 1}><Link href={pageUrl(Math.max(1, page - 1))}>Previous</Link></Button><Button asChild size="sm" variant="secondary" disabled={page >= totalPages}><Link href={pageUrl(Math.min(totalPages, page + 1))}>Next</Link></Button></div></div></Card>
  </PageContainer>;
}
