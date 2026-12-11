import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { listCustomFields } from "@/lib/contacts/custom-fields";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { CustomFieldManager } from "@/components/member/custom-field-manager";

export const metadata: Metadata = { title: "Custom fields" };

export default async function CustomFieldsSettingsPage() {
  const member = await requireMember();
  const fields = await listCustomFields(member.id);
  return <PageContainer><PageHeader eyebrow="Settings" title="Custom fields" icon={ListChecks} description="Define structured details that appear on every contact and travel with exports and backups." /><div className="max-w-3xl"><CustomFieldManager fields={fields} /></div></PageContainer>;
}
