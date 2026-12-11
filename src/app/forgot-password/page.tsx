import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Password recovery" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot your password?"
      subtitle="Contact Book does not send password-reset email. Here is the safest way back into your account."
      backHref="/login"
      backLabel="Back to sign in"
    >
      <div className="space-y-4">
        <div className="flex size-10 items-center justify-center rounded-lg border border-line bg-surface-2 text-brand-ink">
          <KeyRound size={18} />
        </div>
        <p className="text-[12.5px] leading-6 text-ink-muted">
          If you are still signed in on another device, open <strong className="font-medium text-ink">Settings → Security</strong> and
          change your password there. The new password takes effect immediately.
        </p>
        <Alert tone="neutral" icon={ShieldCheck} title="Administrator-assisted recovery">
          Contact Book does not send reset email. If you are locked out everywhere, ask an administrator to issue a one-time setup link.
          The link expires after 24 hours, works once, and lets you choose a new password. Administrators can never see your existing password.
        </Alert>
        <div className="space-y-2 pt-1">
          <Button asChild className="w-full" size="lg"><Link href="/login">Return to sign in</Link></Button>
          <Button asChild variant="ghost" className="w-full" size="sm"><Link href="/register">Create a new account instead</Link></Button>
        </div>
      </div>
    </AuthShell>
  );
}
