import Link from "next/link";
import type { Metadata } from "next";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { UsersRound, Plus } from "lucide-react";
import { db } from "@/db";
import { groupMembers, groups, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "All groups · Admin" };
const PAGE_SIZE = 25;

export default async function AdminGroupsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requireAdminPage(); const query = await searchParams;
  const page = Math.max(1, Math.min(1_000_000, Number(query.page) || 1)); const search = query.q?.trim().slice(0, 120);
  const where = search ? or(ilike(groups.name, `%${search}%`), ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`)) : undefined;
  const [total, rows] = await Promise.all([
    db.select({ value: count() }).from(groups).innerJoin(users, eq(users.id, groups.ownerId)).where(where),
    db.select({ id: groups.id, name: groups.name, description: groups.description, ownerId: groups.ownerId, createdAt: groups.createdAt, memberName: users.name, memberEmail: users.email, contactsCount: count(groupMembers.contactId) }).from(groups).innerJoin(users, eq(users.id, groups.ownerId)).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(where).groupBy(groups.id, users.id).orderBy(desc(groups.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
  ]);
  const totalCount = Number(total[0]?.value ?? 0); const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  await recordAdminAction({ adminUsername: admin.username, action: "groups.admin_list_viewed", resourceType: "group_list", metadata: { returned: rows.length, page, searchApplied: Boolean(search) } });
  const pageHref = (target: number) => `/admin/groups?page=${target}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
  return <PageContainer><PageHeader eyebrow="Cross-member records" title="Groups" icon={UsersRound} description="Review, create, and maintain member-owned contact groups." actions={<Button asChild><Link href="/admin/groups/new"><Plus size={15} /> Add group</Link></Button>} /><Card className="mb-4 p-4"><form action="/admin/groups" method="get" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><Input name="q" defaultValue={search} placeholder="Search groups or member" /><Button type="submit" variant="secondary">Search</Button></form></Card><Card className="overflow-hidden"><div className="table-scroll"><table className="w-full text-left"><thead><tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase text-[var(--muted)]"><th className="px-4 py-3">Group</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Contacts</th><th className="px-4 py-3">Created</th><th /></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((group) => <tr key={group.id} className="hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><Link href={`/admin/groups/${group.id}`} className="text-xs font-semibold hover:text-[var(--accent)]">{group.name}</Link><p className="mt-1 text-[10px] text-[var(--muted)]">{group.description || "No description"}</p></td><td className="px-4 py-3"><Link href={`/admin/members/${group.ownerId}?section=groups`} className="block text-xs font-medium hover:text-[var(--accent)]">{group.memberName}</Link><span className="text-[10px] text-[var(--muted)]">{group.memberEmail}</span></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{group.contactsCount}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(group.createdAt)}</td><td className="px-4 py-3 text-right"><Link href={`/admin/groups/${group.id}`} className="text-xs font-semibold text-[var(--accent)]">Manage</Link></td></tr>)}{!rows.length ? <tr><td colSpan={5} className="p-10 text-center text-sm text-[var(--muted)]">No groups found.</td></tr> : null}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]"><span>{totalCount} groups · page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild size="sm" variant="secondary" disabled={page <= 1}><Link href={pageHref(Math.max(1, page - 1))}>Previous</Link></Button><Button asChild size="sm" variant="secondary" disabled={page >= totalPages}><Link href={pageHref(Math.min(totalPages, page + 1))}>Next</Link></Button></div></div></Card></PageContainer>;
}
