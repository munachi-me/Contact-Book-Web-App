import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/#product", label: "Overview" },
      { href: "/#features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/register", label: "Create account" },
    ],
  },
  {
    title: "Workspace",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/#security", label: "Privacy" },
      { href: "/pricing#faq", label: "Plan FAQ" },
      { href: "/admin/login", label: "Administrator" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/#features", label: "Contact organization" },
      { href: "/#features", label: "Sharing" },
      { href: "/#features", label: "Import & export" },
      { href: "/#features", label: "Birthdays" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo size={27} />
            <p className="mt-3 max-w-xs text-[12px] leading-5 text-ink-muted">
              A private, thoughtfully designed home for your people. Organize the details that matter and share only what you choose.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-[10.5px] text-ink-muted">
              <span className="size-1.5 rounded-full bg-success" /> Free plan available now
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">{column.title}</h2>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="text-[12px] text-ink-soft transition-colors hover:text-ink">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[11px] text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Contact Book. Built for the people who matter.</p>
          <p>Email &amp; password only · No tracking pixels · Export anytime</p>
        </div>
      </div>
    </footer>
  );
}
