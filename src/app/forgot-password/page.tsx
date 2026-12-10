import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  return <main className="flex min-h-screen items-center justify-center px-4 py-10"><section className="w-full max-w-[440px] rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow)] sm:p-9">
    <Link href="/login" className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)]"><ArrowLeft size={14} /> Back to sign in</Link>
    <span className="mb-6 flex size-11 items-center justify-center rounded-[15px] bg-[var(--accent-soft)] text-[var(--accent)]"><KeyRound size={21} /></span>
    <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--accent)]">Account recovery</p>
    <h1 className="mt-2 text-2xl font-bold tracking-tight">Forgot your password?</h1>
    <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Contact Book does not send password-reset email. If you are still signed in on another device, change your password in Settings → Security.</p>
    <div className="mt-6 flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-xs leading-5 text-[var(--muted)]"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-[var(--success)]" /><p>Member credentials are managed by Neon. The separate Contact Book administrator cannot see or reset member passwords. If you are locked out, contact the application owner for help with the Neon Auth account.</p></div>
    <Button asChild className="mt-6 w-full" variant="secondary"><Link href="/login">Return to sign in</Link></Button>
  </section></main>;
}
