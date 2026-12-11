import Link from "next/link";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/product-tour", label: "Product tour" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[var(--header-bg)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Contact Book home">
          <Logo size={27} />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-2 py-1.5 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/register">Get started</Link>
          </Button>
          <details className="relative md:hidden">
            <summary className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink [&::-webkit-details-marker]:hidden" aria-label="Open menu">
              <Menu size={17} />
            </summary>
            <div className="absolute right-0 top-10 w-48 rounded-lg border border-line bg-surface p-1 shadow-md">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="block rounded-[5px] px-2.5 py-2 text-[12.5px] text-ink-soft hover:bg-surface-2 hover:text-ink">
                  {link.label}
                </Link>
              ))}
              <Link href="/login" className="block rounded-[5px] px-2.5 py-2 text-[12.5px] text-ink-soft hover:bg-surface-2 hover:text-ink sm:hidden">
                Sign in
              </Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
