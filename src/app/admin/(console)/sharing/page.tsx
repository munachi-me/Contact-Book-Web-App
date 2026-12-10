import type { Metadata } from "next";
import { Share2 } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-guard";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { SharingManager } from "@/components/admin/sharing-manager";

export const metadata: Metadata = { title: "Sharing · Admin" };

export default async function AdminSharingPage() {
  await requireAdminPage();
  return <PageContainer><PageHeader eyebrow="Access governance" title="Sharing" icon={Share2} description="Review and revoke contact and group shares, and manage pending invitations. Every change is audited." /><SharingManager /></PageContainer>;
}
