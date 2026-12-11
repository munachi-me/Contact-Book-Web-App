"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  BriefcaseBusiness,
  ContactRound,
  CreditCard,
  LayoutDashboard,
  Menu,
  Settings2,
  Share2,
  ShieldCheck,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminLogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/cn";

const NAV = [
  { group: "Operations", items: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/members", label: "Members", icon: Users },
    { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
    { href: "/admin/plans", label: "Plans", icon: ShieldCheck },
  ] },
  { group: "Directory", items: [
    { href: "/admin/contacts", label: "Contacts", icon: ContactRound },
    { href: "/admin/groups", label: "Groups", icon: UsersRound },
    { href: "/admin/companies", label: "Companies", icon: BriefcaseBusiness },
    { href: "/admin/sharing", label: "Sharing", icon: Share2 },
  ] },
  { group: "System", items: [
    { href: "/admin/activity", label: "Activity & audit", icon: Activity },
    { href: "/admin/settings", label: "Settings", icon: Settings2 },
  ] },
];

function isActive(path: string, href: string) {
  return href === "/admin" ? path === href : path.startsWith(href);
}

export function AdminShell({ children, username }: { children: React.ReactNode; username: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const current =
    NAV.flatMap((group) => group.items).find((item) => isActive(path, item.href))?.label ??
    (path.includes("/members/") ? "Member workspace" : path.includes("/contacts/") ? "Contact record" : path.includes("/groups/") ? "Group record" : path.includes("/companies/") ? "Company record" : "Control center");

  const sidebar = (
    <div className="flex h-full flex-col bg-inverse-canvas text-white">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <Link href="/admin" className="flex items-center gap-2.5" aria-label="Contact Book administration">
          <LogoMark size={26} tone="inverse" />
          <span className="flex items-baseline gap-1.5">
            <span className="text-[13.5px] font-semibold tracking-[-0.02em] text-white">Contact Book</span>
            <span className="rounded border border-white/15 px-1 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/50">Admin</span>
          </span>
        </Link>
        <button className="text-white/60 md:hidden" onClick={() => setOpen(false)} aria-label="Close navigation">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 py-3">
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand" />
          <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-white/45">Administrator</span>
          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand" />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-4 scrollbar-subtle" aria-label="Administrator navigation">
        {NAV.map((group, index) => (
          <div key={group.group} className={cn(index > 0 && "mt-4")}>
            <p className="mb-1.5 px-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">{group.group}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(path, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium transition-colors",
                      active ? "bg-white/[0.08] text-white" : "text-white/55 hover:bg-white/[0.05] hover:text-white",
                    )}
                  >
                    {active ? <span className="absolute -left-2.5 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-brand" /> : null}
                    <item.icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-brand" : "text-white/40")} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-[9px] font-bold text-brand-contrast">{username.slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="text-[8.5px] uppercase tracking-[0.12em] text-white/35">Signed in</p>
            <p className="truncate text-[11px] font-medium text-white">{username}</p>
          </div>
        </div>
        <Link href="/" className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] text-white/50 transition-colors hover:bg-white/[0.05] hover:text-white">
          <ArrowUpRight className="h-3.5 w-3.5" /> View public site
        </Link>
        <div className="mt-1 flex items-center gap-1">
          <AdminLogoutButton />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[228px] md:block">{sidebar}</aside>
      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button className="animate-fade-in absolute inset-0 bg-black/55" onClick={() => setOpen(false)} aria-label="Close navigation" />
          <aside className="animate-panel relative h-full w-[262px] shadow-lg">{sidebar}</aside>
        </div>
      ) : null}
      <div className="md:pl-[228px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-[var(--header-bg)] px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-2 md:hidden" aria-label="Open administrator navigation">
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[12px]">
              <span className="hidden text-faint sm:inline">Control center</span>
              <span className="hidden text-line-strong sm:inline">/</span>
              <span className="truncate font-medium text-ink">{current}</span>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] text-ink-muted sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Admin session
            </span>
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-4 pb-14 pt-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}
