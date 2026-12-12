import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { requireUser } from "@/lib/user-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileSettingsForm } from "@/components/user/settings-forms";
import { ProfileImageManager } from "@/components/user/profile-image-manager";
import { isImageStorageConfigured } from "@/lib/server-config";
import { effectiveImageUploadBytes, getPlanDefinition, getPlatformSettings } from "@/lib/subscriptions/plan-service";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const user = await requireUser();
  const [plan, settings] = await Promise.all([getPlanDefinition(user.subscriptionPlan), getPlatformSettings()]);
  return <PageContainer><PageHeader eyebrow="Your account" title="Profile" icon={UserRound} description="Keep your account identity and profile photo current." /><div className="mx-auto max-w-2xl space-y-4"><ProfileImageManager hasImage={Boolean(user.avatarKey)} storageEnabled={isImageStorageConfigured()} imageUploadLimitBytes={effectiveImageUploadBytes(plan, settings)} uploadsAllowed={plan.features.userProfilePhoto && plan.limits.profilePictures > 0} /><ProfileSettingsForm initialName={user.name} initialEmail={user.email} /></div></PageContainer>;
}
