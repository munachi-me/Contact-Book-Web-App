import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { ContactRound } from "lucide-react";
import { db } from "@/db";
import { companies, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ContactForm } from "@/components/member/contact-form";
import { ResourceOwnerPicker } from "@/components/admin/resource-owner-picker";
import { listCustomFields } from "@/lib/contacts/custom-fields";

export const metadata: Metadata = { title: "Create contact · Admin" };

function internalReturnTo(value?: string) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/admin/contacts";
}

export default async function AdminNewContactPage({ searchParams }: { searchParams: Promise<{ memberId?: string; returnTo?: string }> }) {
  const admin = await requireAdminPage();
  const query = await searchParams;
  const members = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).orderBy(asc(users.name));
  const selected = members.find((member) => member.id === query.memberId);
  const returnTo = internalReturnTo(query.returnTo);
  if (!selected) return <PageContainer><PageHeader eyebrow="Cross-member records" title="Create contact" icon={ContactRound} description="Choose the member who will own this contact." /><ResourceOwnerPicker members={members} selectedId={query.memberId} action="/admin/contacts/new" returnTo={returnTo} title="Choose contact owner" /></PageContainer>;
  const [companyOptions, customFields] = await Promise.all([
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, selected.id)).orderBy(asc(companies.name)),
    listCustomFields(selected.id),
  ]);
  await recordAdminAction({ adminUsername: admin.username, action: "contact.create_form_opened", resourceType: "contact", affectedMemberId: selected.id });
  return <PageContainer><PageHeader eyebrow="Cross-member records" title="Create contact" icon={ContactRound} description={`Create a contact in ${selected.name}’s personal workspace.`} /><div className="mb-5 rounded-lg border border-line bg-surface p-3 text-[11.5px]"><span className="text-ink-muted">Owner:</span> <strong>{selected.name}</strong> <span className="text-ink-muted">· {selected.email}</span></div><ContactForm companyOptions={companyOptions} adminEndpoint={`/api/admin/members/${selected.id}/contacts`} memberId={selected.id} adminReturnHref={returnTo} customFields={customFields} /></PageContainer>;
}
