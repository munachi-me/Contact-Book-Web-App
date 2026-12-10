import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, LockKeyhole, ArrowLeft } from "lucide-react";
import { getAdminSession } from "@/lib/admin-session";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { isAdminAuthenticationConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Administrator sign in" };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const configured = isAdminAuthenticationConfigured();
  if (configured && await getAdminSession()) redirect("/admin");
  return <main className="flex min-h-screen items-center justify-center bg-[#101a2f] px-4 py-10 text-white">
    <div className="w-full max-w-[440px]">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-[#9aa9c2] transition hover:text-white"><ArrowLeft size={14} /> Back to Contact Book</Link>
      <section className="rounded-[24px] border border-[#2b3c5d] bg-[#17233a] p-7 shadow-[0_25px_90px_rgba(0,0,0,.32)] sm:p-9">
        <span className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-[#2d4c84] text-[#b9cdff]"><ShieldCheck size={23} /></span>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#90abeb]">Restricted access</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Administrator sign in</h1>
        <p className="mt-2 text-sm leading-6 text-[#a9b6cb]">This environment is separate from member accounts and sessions.</p>
        {configured ? <AdminLoginForm /> : <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-5 text-amber-200">Administrator login is disabled until <code>ADMIN_USERNAME</code>, a strong plaintext <code>ADMIN_PASSWORD</code>, <code>ADMIN_SESSION_SECRET</code>, and database access are configured on the server.</div>}
        <div className="mt-6 flex items-start gap-2 border-t border-[#2b3c5d] pt-5 text-[10px] leading-5 text-[#95a4ba]"><LockKeyhole size={13} className="mt-0.5 shrink-0" />Sign-in attempts are rate limited. Sessions expire after eight hours and are stored separately from member sessions.</div>
      </section>
      <p className="mt-5 text-center text-[10px] text-[#7e8da7]">Environment-configured identity · No member role can access this area</p>
    </div>
  </main>;
}
