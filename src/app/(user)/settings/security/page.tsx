import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { getCurrentUser, listMemberSessions } from "@/lib/user-session";
import { redirect } from "next/navigation";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { DeleteAccountForm, PasswordChangeForm, SessionManager } from "@/components/user/settings-forms";

export const metadata: Metadata = { title: "Security settings" };

export default async function SecurityPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  const activeSessions = await listMemberSessions(current.user.id);
  return <PageContainer><PageHeader eyebrow="Your account" title="Security" icon={KeyRound} description="Update your credentials and review where your account is signed in." /><div className="mx-auto max-w-2xl space-y-5"><PasswordChangeForm /><SessionManager sessions={activeSessions} currentSessionId={current.sessionId} /><DeleteAccountForm /></div></PageContainer>;
}
