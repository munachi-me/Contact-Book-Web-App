import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileSettingsForm } from "@/components/member/settings-forms";
import { ProfileImageManager } from "@/components/member/profile-image-manager";
import { isImageStorageConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const member = await requireMember();
  return <PageContainer><PageHeader eyebrow="Your account" title="Profile" icon={UserRound} description="Keep your account identity and profile photo current." /><div className="mx-auto max-w-2xl space-y-4"><ProfileImageManager hasImage={Boolean(member.avatarKey)} storageEnabled={isImageStorageConfigured()} /><ProfileSettingsForm initialName={member.name} initialEmail={member.email} /></div></PageContainer>;
}
