import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, BriefcaseBusiness } from "lucide-react";
import { db } from "@/db";
import { companies, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CompanyForm } from "@/components/member/company-form";

export const metadata: Metadata = { title: "Edit company · Admin" };
function internalReturnTo(value: string | undefined, fallback: string) { return value?.startsWith("/") && !value.startsWith("//") ? value : fallback; }

export default async function AdminCompanyDetailPage({ params, searchParams }: { params: Promise<{ companyId: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const admin = await requireAdminPage(); const [{ companyId }, query] = await Promise.all([params, searchParams]);
  const [company] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
  if (!company) notFound();
  const [owner] = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, company.ownerId)).limit(1);
  if (!owner) notFound();
  const returnTo = internalReturnTo(query.returnTo, `/admin/members/${owner.id}?section=companies`);
  await recordAdminAction({ adminUsername: admin.username, action: "company.editor_viewed", resourceType: "company", resourceId: companyId, affectedMemberId: owner.id });
  return <PageContainer><div className="mb-4"><Button asChild size="sm" variant="ghost"><Link href={returnTo}><ArrowLeft size={14} /> Back</Link></Button></div><PageHeader eyebrow={`Owned by ${owner.name} · audited admin access`} title={company.name} icon={BriefcaseBusiness} description="Edit company details and internal notes. Contact ownership remains with this member." /><Card className="mb-5 p-4"><p className="text-xs"><span className="text-[var(--muted)]">Member owner:</span> <Link href={`/admin/members/${owner.id}?section=companies`} className="font-semibold text-[var(--accent)]">{owner.name}</Link> <span className="text-[var(--muted)]">· {owner.email}</span></p></Card><CompanyForm initial={company} adminMemberId={owner.id} adminReturnHref={returnTo} /></PageContainer>;
}
