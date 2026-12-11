import Link from "next/link";
import { ArrowLeft, Compass, ContactRound, Home } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-5 py-16 text-center">
      <div className="pointer-events-none absolute inset-0 surface-grid mask-fade-b opacity-35" />
      <div className="relative w-full max-w-lg">
        <Link href="/" aria-label="Contact Book home" className="inline-flex"><Logo size={30} /></Link>
        <div className="mt-10 flex justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-brand-ink shadow-md"><Compass size={25} /></span>
        </div>
        <p className="mt-6 font-mono text-[11px] font-medium tracking-[0.14em] text-faint">404 / PAGE NOT FOUND</p>
        <h1 className="mt-3 text-balance text-[32px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink">This page is not in the book.</h1>
        <p className="mx-auto mt-3 max-w-sm text-[13px] leading-6 text-ink-muted">The address may have changed, or the page may belong to a workspace you no longer have access to.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button asChild><Link href="/"><Home size={14} /> Back to home</Link></Button>
          <Button asChild variant="secondary"><Link href="/dashboard"><ContactRound size={14} /> Open workspace</Link></Button>
          <Button asChild variant="ghost"><Link href="/contact"><ArrowLeft size={14} /> Get help</Link></Button>
        </div>
        <div className="mt-9 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[11px] text-ink-muted">
          <Link href="/features" className="hover:text-ink">Features</Link>
          <Link href="/pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/login" className="hover:text-ink">Sign in</Link>
          <Link href="/admin/login" className="hover:text-ink">Administrator</Link>
        </div>
      </div>
    </main>
  );
}
