"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { completeCredentialSetup } from "@/lib/auth-client";
import { AuthShell } from "@/components/auth/auth-shell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function CredentialSetupForm({ token, authReady = true }: { token: string; authReady?: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return toast.error("This setup link is missing its token.");
    if (password !== confirm) return toast.error("Passwords do not match.");
    if (password.length < 12) return toast.error("Use at least 12 characters.");
    setBusy(true);
    try {
      await completeCredentialSetup({ token, password });
      toast.success("Your account is ready.");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete account setup.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Account setup"
      title="Choose your password"
      subtitle="Your administrator issued a one-time setup link. Set a private password to activate normal account access."
      backHref="/login"
      backLabel="Back to sign in"
      footer={
        <p className="text-center text-[11.5px] text-ink-muted">
          Need a new link? <Link className="font-medium text-brand-ink underline-offset-4 hover:underline" href="/forgot-password">Read recovery steps</Link>
        </p>
      }
    >
      {!authReady ? (
        <Alert tone="warning" icon={ShieldCheck} title="Account setup is temporarily unavailable" className="mb-4">
          Member authentication or the Contact Book database is not configured on this server yet.
        </Alert>
      ) : null}
      {!token ? (
        <Alert tone="danger" icon={KeyRound} title="This link is incomplete" className="mb-4">
          Ask an administrator to issue a new one-time setup link.
        </Alert>
      ) : null}
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" htmlFor="setup-password" hint="Use 12 to 128 characters.">
          <div className="relative">
            <Input
              id="setup-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              className="h-10 pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShow((value) => !value)}
              className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted transition hover:bg-surface-2 hover:text-ink"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
        <Field label="Confirm new password" htmlFor="setup-confirm">
          <Input
            id="setup-confirm"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            minLength={12}
            maxLength={128}
            className="h-10"
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !authReady || !token}>
          {busy ? <><Loader2 size={15} className="animate-spin" /> Activating…</> : <>Activate account <ArrowRight size={15} /></>}
        </Button>
      </form>
    </AuthShell>
  );
}
