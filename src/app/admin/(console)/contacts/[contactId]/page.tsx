import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, ContactRound } from "lucide-react";
import { db } from "@/db";
import { companies, contacts, users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { getOwnedContactsByIds } from "@/lib/contacts/repository";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { isImageStorageConfigured } from "@/lib/server-config";
import { Button } from "@/components/ui/button";
import { ContactForm } from "@/components/member/contact-form";
import { DeleteContactButton } from "@/components/admin/delete-contact-button";
import { getContactCustomValues, listCustomFields } from "@/lib/contacts/custom-fields";

export const metadata: Metadata = { title: "Edit contact · Admin" };

function internalReturnTo(value?: string) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/admin/contacts";
}

export default async function AdminContactDetailPage({ params, searchParams }: { params: Promise<{ contactId: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const admin = await requireAdminPage();
  const [{ contactId }, query] = await Promise.all([params, searchParams]);
  const [row] = await db.select().from(contacts).where(eq(contacts.id, contactId)).limit(1);
  if (!row) notFound();
  const [[owner], companyOptions, [contact], customFields, customValues] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, row.ownerId)).limit(1),
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, row.ownerId)).orderBy(companies.name),
    getOwnedContactsByIds(row.ownerId, [contactId]),
    listCustomFields(row.ownerId),
    getContactCustomValues(contactId),
  ]);
  if (!owner || !contact) notFound();
  const returnTo = internalReturnTo(query.returnTo ?? `/admin/members/${owner.id}?section=contacts`);
  await recordAdminAction({ adminUsername: admin.username, action: "contact.editor_viewed", resourceType: "contact", resourceId: contactId, affectedMemberId: owner.id });
  const initial = {
    id: contact.id, firstName: contact.firstName, middleName: contact.middleName, lastName: contact.lastName,
    displayName: contact.displayName, jobTitle: contact.jobTitle, website: contact.website, birthday: contact.birthday, birthdayHasYear: contact.birthdayHasYear,
    companyId: contact.companyId, isFavorite: contact.isFavorite, hasImage: Boolean(contact.imageKey),
    phones: contact.phones.map(({ value, label }) => ({ value, label })),
    emails: contact.emails.map(({ value, label }) => ({ value, label })),
    addresses: contact.addresses.map(({ label, line1, line2, city, region, postalCode, country }) => ({ label, line1, line2, city, region, postalCode, country })),
    socialLinks: contact.socialLinks.map(({ platform, url }) => ({ platform, url })),
    labels: contact.labels,
    customValues,
  };
  const contactName = contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ");
  return <PageContainer><div className="mb-4"><Button asChild size="sm" variant="ghost"><Link href={returnTo}><ArrowLeft size={14} /> Back</Link></Button></div><PageHeader eyebrow={`Owned by ${owner.name} · audited admin access`} title={contactName} icon={ContactRound} description={`Editing a personal contact in ${owner.name}’s workspace. Private notes are not included in this editor.`} actions={<DeleteContactButton contactId={contactId} name={contactName} returnTo={returnTo} />} /><ContactForm initial={initial} companyOptions={companyOptions} adminEndpoint="/api/admin/contacts" memberId={owner.id} adminReturnHref={returnTo} imageStorageEnabled={isImageStorageConfigured()} customFields={customFields} /></PageContainer>;
}
