"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/components/auth/auth-shell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function AuthCard({ mode, nextPath = "/dashboard", authReady = true }: { mode: "login" | "register"; nextPath?: string; authReady?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      if (!authReady) {
        toast.error(isLogin ? "Member authentication and database configuration are required before sign-in." : "Member authentication and database configuration are required before registration.");
        return;
      }
      if (isLogin) {
        const result = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
        if (result.error) throw new Error(result.error.message);
      } else {
        const result = await authClient.signUp.email({ name: name.trim(), email: email.trim().toLowerCase(), password });
        if (result.error) throw new Error(result.error.message);
      }
      toast.success(isLogin ? "Welcome back." : "Your Free workspace is ready.");
      router.replace(isLogin ? nextPath : "/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "We couldn't complete that request. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      eyebrow={isLogin ? "Welcome back" : "Create your workspace"}
      title={isLogin ? "Sign in to Contact Book" : "Start with your people"}
      subtitle={
        isLogin
          ? "Your contacts, groups, and notes are right where you left them."
          : "Your Free plan is active immediately. No email verification and no payment details."
      }
      footer={
        <p className="text-center text-[11.5px] text-ink-muted">
          {isLogin ? "New to Contact Book?" : "Already have an account?"}{" "}
          <Link className="font-medium text-brand-ink underline-offset-4 hover:underline" href={isLogin ? "/register" : "/login"}>
            {isLogin ? "Create an account" : "Sign in"}
          </Link>
        </p>
      }
    >
      {!authReady ? (
        <Alert tone="warning" icon={ShieldCheck} title={isLogin ? "Sign-in is temporarily unavailable" : "Registration is temporarily unavailable"} className="mb-4">
          Member authentication or the Contact Book database is not configured on this server yet.
        </Alert>
      ) : null}

      <form onSubmit={submit} className="space-y-4">
        {!isLogin ? (
          <Field label="Full name" htmlFor="name">
            <Input id="name" name="name" autoComplete="name" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required className="h-10" />
          </Field>
        ) : null}
        <Field label="Email address" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required className="h-10" />
        </Field>
        <Field label="Password" htmlFor="password" hint={isLogin ? undefined : "Use 12 to 128 characters."}>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder={isLogin ? "Enter your password" : "At least 12 characters"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={isLogin ? undefined : 12}
              maxLength={128}
              className="h-10 pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted transition hover:bg-surface-2 hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
        {isLogin ? (
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-[11.5px] font-medium text-brand-ink underline-offset-4 hover:underline">Forgot password?</Link>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-md border border-line bg-surface-2/50 px-2.5 py-2 text-[10.5px] leading-4 text-ink-muted">
            <LockKeyhole size={13} className="mt-0.5 shrink-0 text-brand-ink" />
            Your password is never visible to administrators. Free plan assigned automatically.
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !authReady}>
          {busy ? <><Loader2 size={15} className="animate-spin" /> Please wait…</> : <>{isLogin ? "Sign in" : "Create free account"} <ArrowRight size={15} /></>}
        </Button>
      </form>
    </AuthShell>
  );
}
