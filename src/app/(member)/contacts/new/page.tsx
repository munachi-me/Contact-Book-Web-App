import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { ContactForm } from "@/components/member/contact-form";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { isImageStorageConfigured } from "@/lib/server-config";
import { ContactRound } from "lucide-react";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { effectiveImageUploadBytes, getPlanDefinition, getPlatformSettings } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { listCustomFields } from "@/lib/contacts/custom-fields";

export const metadata: Metadata = { title: "Add contact" };

export default async function NewContactPage() {
  const member = await requireMember();
  const [companyOptions, usage, plan, settings, customFields] = await Promise.all([
    db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.ownerId, member.id)).orderBy(asc(companies.name)),
    getMemberUsage(member.id),
    getPlanDefinition(member.subscriptionPlan),
    getPlatformSettings(),
    listCustomFields(member.id),
  ]);
  return <PageContainer><PageHeader eyebrow="Your directory" title="Add a contact" icon={ContactRound} description="Start with a name, then add as much useful detail as you need." />{usage.contacts >= plan.limits.contacts ? <ResourceLimitNotice resource="contacts" current={usage.contacts} limit={plan.limits.contacts} planName={plan.name} /> : <div className="mx-auto max-w-3xl"><ContactForm companyOptions={companyOptions} imageStorageEnabled={isImageStorageConfigured()} imageUploadLimitBytes={effectiveImageUploadBytes(plan, settings)} imageUploadsAllowed={plan.features.contactPhotos} customFields={customFields} /></div>}</PageContainer>;
}
