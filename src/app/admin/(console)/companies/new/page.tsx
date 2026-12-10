import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { BriefcaseBusiness } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { CompanyForm } from "@/components/member/company-form";
import { ResourceOwnerPicker } from "@/components/admin/resource-owner-picker";

export const metadata: Metadata = { title: "Create company · Admin" };
function internalReturnTo(value?: string) { return value?.startsWith("/") && !value.startsWith("//") ? value : "/admin/companies"; }

export default async function AdminNewCompanyPage({ searchParams }: { searchParams: Promise<{ memberId?: string; returnTo?: string }> }) {
  await requireAdminPage(); const query = await searchParams;
  const members = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).orderBy(asc(users.name));
  const selected = members.find((member) => member.id === query.memberId); const returnTo = internalReturnTo(query.returnTo);
  if (!selected) return <PageContainer><PageHeader eyebrow="Cross-member records" title="Create company" icon={BriefcaseBusiness} description="Choose the member who will own this organization record." /><ResourceOwnerPicker members={members} selectedId={query.memberId} action="/admin/companies/new" returnTo={returnTo} title="Choose company owner" /></PageContainer>;
  return <PageContainer><PageHeader eyebrow={`Owner · ${selected.name}`} title="Create company" icon={BriefcaseBusiness} description={`Create a company record in ${selected.name}’s workspace.`} /><CompanyForm adminMemberId={selected.id} adminReturnHref={returnTo} /></PageContainer>;
}
