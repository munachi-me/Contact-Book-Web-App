import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const columns = [
  { title: "Product", links: [
    { href: "/features", label: "Features" },
    { href: "/product-tour", label: "Product tour" },
    { href: "/pricing", label: "Pricing" },
    { href: "/how-it-works", label: "How it works" },
  ] },
  { title: "Company", links: [
    { href: "/about", label: "About" },
    { href: "/faq", label: "FAQ" },
    { href: "/contact", label: "Help & contact" },
    { href: "/register", label: "Create account" },
  ] },
  { title: "Trust", links: [
    { href: "/security", label: "Security" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
    { href: "/admin/login", label: "Administrator" },
  ] },
  { title: "Account", links: [
    { href: "/login", label: "Sign in" },
    { href: "/register", label: "Get started" },
    { href: "/plans", label: "Plan & usage" },
    { href: "/settings", label: "Settings" },
  ] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div>
            <Logo size={28} />
            <p className="mt-4 max-w-xs text-[12.5px] leading-6 text-ink-muted">
              A private, thoughtfully designed home for your people. Keep the details that matter and share only what you choose.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1 text-[10.5px] text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Free plan available · No card required
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-faint">{column.title}</h2>
              <ul className="mt-3.5 space-y-2.5">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="text-[12.5px] text-ink-muted transition-colors hover:text-ink">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Contact Book 2.0. Your data stays yours.</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <Link href="/security" className="hover:text-ink">Security</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
