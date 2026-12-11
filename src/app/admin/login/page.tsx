import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import { getAdminSession } from "@/lib/admin-session";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { Logo } from "@/components/brand/logo";
import { Alert } from "@/components/ui/alert";
import { isAdminAuthenticationConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Administrator sign in" };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const configured = isAdminAuthenticationConfigured();
  if (configured && (await getAdminSession())) redirect("/admin");
  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-inverse-canvas p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 opacity-[0.14] surface-grid" />
        <Link href="/" aria-label="Contact Book home"><Logo size={29} tone="inverse" subtitle="Platform console" /></Link>
        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-inverse-line bg-inverse-surface px-2.5 py-1 text-[10.5px] font-medium text-white/70"><ShieldCheck size={12} className="text-brand" /> Restricted environment</span>
          <h2 className="mt-4 text-[34px] font-semibold leading-[1.08] tracking-[-0.04em]">Operations, with a clear audit trail.</h2>
          <p className="mt-3 text-[13px] leading-6 text-white/55">This console is separate from member accounts. Sensitive cross-member access, subscription review, and resource mutations are recorded.</p>
        </div>
        <div className="relative rounded-lg border border-inverse-line bg-inverse-surface p-4">
          <div className="flex items-center gap-2 text-[10.5px] font-medium text-white/50"><LockKeyhole size={12} className="text-brand" /> Environment-configured identity</div>
          <p className="mt-2 text-[11px] leading-5 text-white/45">No member role can access this area. Sessions expire after eight hours and are stored separately from member sessions.</p>
        </div>
      </aside>

      <section className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-muted transition hover:text-ink"><ArrowLeft size={13} /> Back to Contact Book</Link>
          <Link href="/" className="lg:hidden"><Logo size={26} /></Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[380px]">
            <p className="eyebrow">Administration</p>
            <h1 className="mt-2 text-[27px] font-semibold leading-[1.14] tracking-[-0.035em] text-ink">Administrator sign in</h1>
            <p className="mt-2 text-[12.5px] leading-5 text-ink-muted">Use the environment-configured administrator credentials. Member accounts cannot access this console.</p>
            <div className="mt-7">
              {configured ? <AdminLoginForm /> : (
                <Alert tone="warning" icon={ShieldCheck} title="Administrator login is disabled">
                  Configure <code>ADMIN_USERNAME</code>, a strong plaintext <code>ADMIN_PASSWORD</code>, <code>ADMIN_SESSION_SECRET</code>, and database access on the server.
                </Alert>
              )}
            </div>
            <div className="mt-6 flex items-start gap-2 border-t border-line pt-4 text-[10px] leading-5 text-ink-muted">
              <LockKeyhole size={12} className="mt-0.5 shrink-0" /> Sign-in attempts are rate limited. Sessions expire after eight hours and are stored separately from member sessions.
            </div>
          </div>
        </div>
        <footer className="px-5 py-5 text-center text-[10.5px] text-ink-muted">Environment-configured identity · No member role can access this area</footer>
      </section>
    </main>
  );
}
