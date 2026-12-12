import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { requireUser } from "@/lib/user-session";
import { listCustomFields } from "@/lib/contacts/custom-fields";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { CustomFieldManager } from "@/components/user/custom-field-manager";

export const metadata: Metadata = { title: "Custom fields" };

export default async function CustomFieldsSettingsPage() {
  const user = await requireUser();
  const fields = await listCustomFields(user.id);
  return <PageContainer><PageHeader eyebrow="Settings" title="Custom fields" icon={ListChecks} description="Define structured details that appear on every contact and travel with exports and backups." /><div className="max-w-3xl"><CustomFieldManager fields={fields} /></div></PageContainer>;
}
