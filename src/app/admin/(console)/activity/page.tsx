import type { Metadata } from "next";
import { and, count, desc, ilike, or, sql } from "drizzle-orm";
import { Activity, Search } from "lucide-react";
import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { paginationSchema } from "@/lib/validation";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

export const metadata: Metadata = { title: "Admin audit log" };
const PAGE_SIZE = 25;

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<{ q?: string; action?: string; page?: string }> }) {
  await requireAdminPage(); const query = await searchParams;
  const { page } = paginationSchema.parse({ page: query.page, pageSize: PAGE_SIZE });
  const search = query.q?.trim().slice(0, 120); const action = query.action?.trim().slice(0, 100);
  const conditions = [search ? or(ilike(adminAuditLogs.adminUsername, `%${search}%`), ilike(adminAuditLogs.action, `%${search}%`), ilike(adminAuditLogs.resourceType, `%${search}%`), ilike(adminAuditLogs.resourceId, `%${search}%`), ilike(adminAuditLogs.affectedMemberId, `%${search}%`), sql`${adminAuditLogs.metadata}::text ilike ${`%${search}%`}`) : undefined, action ? ilike(adminAuditLogs.action, `%${action}%`) : undefined].filter(Boolean);
  const where = conditions.length ? and(...conditions) : undefined;
  const [total, rows] = await Promise.all([
    db.select({ value: count() }).from(adminAuditLogs).where(where),
    db.select().from(adminAuditLogs).where(where).orderBy(desc(adminAuditLogs.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
  ]);
  const totalCount = Number(total[0]?.value ?? 0); const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const pageHref = (target: number) => `/admin/activity?page=${target}${search ? `&q=${encodeURIComponent(search)}` : ""}${action ? `&action=${encodeURIComponent(action)}` : ""}`;
  return <PageContainer><PageHeader eyebrow="Security & accountability" title="Admin audit log" icon={Activity} description="Sensitive cross-member access, account changes, notes, sharing mutations, and administrative actions are retained here." /><Card className="mb-4 p-4"><form action="/admin/activity" method="get" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px_auto]"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input name="q" defaultValue={search} placeholder="Search admin, resource, ID, or metadata" className="pl-9" /></div><Input name="action" defaultValue={action} placeholder="Action contains…" /><Button type="submit" variant="secondary">Search</Button></form></Card><Card className="overflow-hidden"><div className="divide-y divide-[var(--border)]">{rows.map((entry) => <article key={entry.id} className="px-4 py-4 sm:px-5"><div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--muted)]"><Activity size={15} /></span><div className="min-w-0"><p className="break-words text-xs font-semibold">{entry.action.replaceAll(".", " · ").replaceAll("_", " ")}</p><p className="mt-1 break-all text-[10px] text-[var(--muted)]">{entry.adminUsername} · {entry.resourceType}{entry.resourceId ? ` · ${entry.resourceId}` : ""}{entry.affectedMemberId ? <> · <Link href={`/admin/members/${entry.affectedMemberId}`} className="text-[var(--accent)] hover:underline">member {entry.affectedMemberId}</Link></> : ""}</p></div></div><div className="flex shrink-0 items-center gap-2"><Badge variant={entry.outcome === "success" ? "green" : "red"}>{entry.outcome}</Badge><time className="text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(entry.createdAt)} UTC</time></div></div>{Object.keys(entry.metadata ?? {}).length ? <details className="ml-11 mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-[var(--accent)]">View recorded metadata</summary><pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--surface-subtle)] p-3 text-[10px] leading-5 text-[var(--muted)]">{JSON.stringify(entry.metadata, null, 2)}</pre></details> : null}</article>)}{!rows.length ? <div className="p-10 text-center text-sm text-[var(--muted)]">No audit entries match these filters.</div> : null}</div><div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]"><span>{totalCount} entries · page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild size="sm" variant="secondary" disabled={page <= 1}><Link href={pageHref(Math.max(1, page - 1))}>Previous</Link></Button><Button asChild size="sm" variant="secondary" disabled={page >= totalPages}><Link href={pageHref(Math.min(totalPages, page + 1))}>Next</Link></Button></div></div></Card></PageContainer>;
}
