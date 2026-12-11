import { notFound, redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ContactRound } from "lucide-react";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { getContactAccess, getContactDetails } from "@/lib/contacts/repository";
import { requireMember } from "@/lib/member-session";
import { ContactForm, type ContactFormValue } from "@/components/member/contact-form";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { isImageStorageConfigured } from "@/lib/server-config";
import { effectiveImageUploadBytes, getMemberPlanDefinition, getPlatformSettings } from "@/lib/subscriptions/plan-service";
import { getContactCustomValues, listCustomFields } from "@/lib/contacts/custom-fields";

export default async function EditContactPage({ params }: { params: Promise<{ contactId: string }> }) {
  const member = await requireMember();
  const { contactId } = await params;
  const [access, contact] = await Promise.all([getContactAccess(contactId, member.id), getContactDetails(contactId, member.id)]);
  if (!contact || !access) notFound();
  if (access.permission === "viewer") redirect(`/contacts/${contactId}`);
  const [plan, settings, customFields, customValues] = await Promise.all([getMemberPlanDefinition(access.contact.ownerId), getPlatformSettings(), listCustomFields(access.contact.ownerId), getContactCustomValues(contactId)]);
  const companyOptions = access.permission === "owner"
    ? await db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, access.contact.ownerId)).orderBy(asc(companies.name))
    : [];
  const formContact: ContactFormValue = {
    id: contact.id,
    firstName: contact.firstName,
    middleName: contact.middleName,
    lastName: contact.lastName,
    displayName: contact.displayName,
    jobTitle: contact.jobTitle,
    website: contact.website,
    birthday: contact.birthday,
    birthdayHasYear: contact.birthdayHasYear,
    companyId: contact.companyId,
    isFavorite: contact.isFavorite,
    hasImage: Boolean(contact.imageKey),
    phones: contact.phones.map(({ value, label }) => ({ value, label })),
    emails: contact.emails.map(({ value, label }) => ({ value, label })),
    addresses: contact.addresses.map(({ label, line1, line2, city, region, postalCode, country }) => ({ label, line1, line2, city, region, postalCode, country })),
    socialLinks: contact.socialLinks.map(({ platform, url }) => ({ platform, url })),
    labels: contact.labels,
    customValues,
  };
  return <PageContainer><PageHeader eyebrow="Your directory" title="Edit contact" icon={ContactRound} description="Changes are saved to the contact owner's record." /><div className="mx-auto max-w-3xl"><ContactForm initial={formContact} companyOptions={companyOptions} imageStorageEnabled={isImageStorageConfigured()} imageUploadLimitBytes={effectiveImageUploadBytes(plan, settings)} imageUploadsAllowed={plan.features.contactPhotos} customFields={customFields} /></div></PageContainer>;
}
