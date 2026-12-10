"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ContactRound, Eye, EyeOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
        toast.error("Member authentication and database configuration are required before sign-in.");
        return;
      }
      if (isLogin) {
        const result = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
        if (result.error) throw new Error(result.error.message);
      } else {
        const result = await authClient.signUp.email({ name: name.trim(), email: email.trim().toLowerCase(), password });
        if (result.error) throw new Error(result.error.message);
      }
      toast.success(isLogin ? "Welcome back." : "Your account is ready.");
      router.replace(isLogin ? nextPath : "/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "We couldn't complete that request. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[430px]">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"><ArrowLeft size={14} /> Back to Contact Book</Link>
        <section className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_16px_55px_rgba(33,56,96,0.08)] sm:p-8">
          <div className="mb-7 flex size-11 items-center justify-center rounded-[15px] bg-[var(--accent)] text-white shadow-md shadow-blue-500/15"><ContactRound size={22} /></div>
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--accent)]">{isLogin ? "Welcome back" : "Create your workspace"}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{isLogin ? "Sign in to your account" : "Start with your people"}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{isLogin ? "Your contacts are right where you left them." : "An active account is created right away. No email verification needed."}</p>
          {!authReady ? <div role="status" className="mt-5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs leading-5 text-amber-800 dark:text-amber-200">Member authentication or the Contact Book database is not configured on the server yet. Sign-in and registration are temporarily disabled.</div> : null}
          <form onSubmit={submit} className="mt-7 space-y-4">
            {!isLogin ? <div><Label htmlFor="name">Full name</Label><Input id="name" name="name" autoComplete="name" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required /></div> : null}
            <div><Label htmlFor="email">Email address</Label><Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required /></div>
            <div>
              <div className="mb-1.5 flex items-center justify-between"><Label htmlFor="password" className="mb-0">Password</Label>{isLogin ? <Link href="/forgot-password" className="text-[11px] font-semibold text-[var(--accent)] hover:underline">Forgot password?</Link> : null}</div>
              <div className="relative"><Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} placeholder={isLogin ? "Enter your password" : "At least 12 characters"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={isLogin ? undefined : 12} maxLength={128} className="pr-11" required /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-muted)]" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            </div>
            {!isLogin ? <p className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-[11px] leading-5 text-[var(--muted)]"><KeyRound size={14} className="shrink-0 text-[var(--accent)]" />Use 12 or more characters. Your password is never visible to administrators.</p> : null}
            <Button type="submit" className="w-full" size="lg" disabled={busy || !authReady}>{busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}{!busy ? <ArrowRight size={16} /> : null}</Button>
          </form>
          <div className="mt-6 border-t border-[var(--border)] pt-5 text-center text-xs text-[var(--muted)]">{isLogin ? "New to Contact Book?" : "Already have an account?"} <Link className="ml-1 font-semibold text-[var(--accent)] hover:underline" href={isLogin ? "/register" : "/login"}>{isLogin ? "Create an account" : "Sign in"}</Link></div>
        </section>
        <p className="mx-auto mt-5 max-w-sm text-center text-[10px] leading-5 text-[var(--muted)]">By continuing, you agree to use Contact Book responsibly. Your personal notes remain private unless you explicitly share them.</p>
      </div>
    </main>
  );
}
