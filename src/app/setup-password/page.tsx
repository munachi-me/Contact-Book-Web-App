import type { Metadata } from "next";
import { CredentialSetupForm } from "@/components/auth/credential-setup-form";
import { isMemberAuthConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Set up your account" };

export default async function SetupPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <CredentialSetupForm token={token?.trim() ?? ""} authReady={isMemberAuthConfigured()} />;
}
