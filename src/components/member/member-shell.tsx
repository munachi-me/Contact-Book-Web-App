"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Cake,
  ContactRound,
  GitMerge,
  FileInput,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings2,
  Share2,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { MemberUserMenu } from "@/components/member/user-menu";
import { CommandPalette, CommandTrigger } from "@/components/member/command-palette";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { PlanDefinition } from "@/lib/subscriptions/plans";

type Item = { href: string; label: string; icon: typeof ContactRound };
const NAV: { group: string; items: Item[] }[] = [
  { group: "Workspace", items: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/contacts", label: "Contacts", icon: ContactRound },
    { href: "/contacts/duplicates", label: "Duplicates", icon: GitMerge },
    { href: "/groups", label: "Groups", icon: UsersRound },
    { href: "/companies", label: "Companies", icon: BriefcaseBusiness },
  ] },
  { group: "Relationships", items: [
    { href: "/birthdays", label: "Birthdays", icon: Cake },
    { href: "/shared/with-me", label: "Shared contacts", icon: Share2 },
    { href: "/invitations", label: "Invitations", icon: ArrowUpRight },
  ] },
  { group: "Data", items: [
    { href: "/import-export", label: "Import & export", icon: FileInput },
    { href: "/activity", label: "Activity", icon: Activity },
  ] },
  { group: "Account", items: [
    { href: "/settings/plan", label: "Plan & usage", icon: Sparkles },
    { href: "/settings", label: "Settings", icon: Settings2 },
  ] },
];

const MOBILE = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/contacts", label: "Contacts", icon: ContactRound },
  { href: "/groups", label: "Groups", icon: UsersRound },
  { href: "/birthdays", label: "Birthdays", icon: Cake },
];

type Usage = {
  contacts: number;
  groups: number;
  companies: number;
  activeSharingRelationships: number;
  pendingInvitations: number;
  csvImportsPerMonth: number;
  vcardImportsPerMonth: number;
  storedImages: number;
};

function active(path: string, href: string) {
  if (href === "/dashboard") return path === href;
  if (href === "/shared/with-me") return path.startsWith("/shared");
  return path === href || path.startsWith(`${href}/`);
}

export function MemberShell({
  children,
  name,
  email,
  hasAvatar,
  notificationCount,
  plan,
  usage,
}: {
  children: React.ReactNode;
  name: string;
  email: string;
  hasAvatar: boolean;
  notificationCount: number;
  plan: PlanDefinition;
  usage: Usage;
}) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCollapsed(localStorage.getItem("contact-book-sidebar") === "collapsed");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const toggle = () => {
    setCollapsed((value) => {
      localStorage.setItem("contact-book-sidebar", value ? "expanded" : "collapsed");
      return !value;
    });
  };

  const current =
    NAV.flatMap((group) => group.items).find((item) => active(path, item.href))?.label ??
    (path.includes("/contacts/") ? "Contact" : path.includes("/groups/") ? "Group" : path.includes("/companies/") ? "Company" : "Workspace");

  const sidebar = (mobile = false) => (
    <div className="flex h-full flex-col bg-surface">
      <div className={cn("flex h-14 shrink-0 items-center border-b border-line", collapsed && !mobile ? "justify-center px-2" : "justify-between px-4")}>
        <Link href="/dashboard" aria-label="Contact Book dashboard" onClick={() => setMobileOpen(false)}>
          {collapsed && !mobile ? <LogoMark size={28} /> : <Logo size={27} />}
        </Link>
        {mobile ? (
          <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-2" aria-label="Close navigation">
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button onClick={toggle} className="rounded-md p-1.5 text-faint transition-colors hover:bg-surface-2 hover:text-ink" aria-label="Collapse sidebar" title="Collapse sidebar">
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      <div className={cn("flex-1 overflow-y-auto scrollbar-subtle py-3", collapsed && !mobile ? "px-2" : "px-3")}>
        {collapsed && !mobile ? (
          <button onClick={toggle} className="mb-3 flex w-full items-center justify-center rounded-lg border border-line py-2 text-faint hover:bg-surface-2 hover:text-ink" aria-label="Expand sidebar">
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        ) : null}
        <Button asChild size={collapsed && !mobile ? "icon" : "sm"} className={cn("mb-4 w-full", collapsed && !mobile && "mx-auto")}>
          <Link href="/contacts/new" title="New contact" onClick={() => setMobileOpen(false)}>
            <Plus className="h-4 w-4" />
            {!collapsed || mobile ? "New contact" : null}
          </Link>
        </Button>
        <nav className="space-y-4" aria-label="Member navigation">
          {NAV.map((group) => (
            <div key={group.group}>
              {(!collapsed || mobile) ? (
                <p className="mb-1.5 px-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-faint">{group.group}</p>
              ) : null}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = active(path, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed && !mobile ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg py-2 text-[12.5px] font-medium transition-colors",
                        collapsed && !mobile ? "justify-center px-2" : "px-2.5",
                        isActive ? "bg-surface-2 text-ink" : "text-ink-muted hover:bg-surface-2/60 hover:text-ink",
                      )}
                    >
                      {isActive && (!collapsed || mobile) ? <span className="absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-brand" /> : null}
                      <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-brand-ink" : "text-faint group-hover:text-ink-muted")} />
                      {(!collapsed || mobile) ? item.label : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className={cn("shrink-0 border-t border-line", collapsed && !mobile ? "p-2" : "p-3")}>
        {collapsed && !mobile ? (
          <Link href="/settings/plan" className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:bg-surface-2 hover:text-ink" title="Plan & usage">
            <Sparkles className="h-4 w-4" />
          </Link>
        ) : (
          <div className="rounded-xl border border-line bg-canvas/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-ink">{plan.name} plan</p>
              <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-brand-ink">Active</span>
            </div>
            <div className="mt-2.5 space-y-2">
              <UsageRow label="Contacts" used={usage.contacts} limit={plan.limits.contacts} />
              <UsageRow label="Groups" used={usage.groups} limit={plan.limits.groups} />
            </div>
            <Link href="/settings/plan" className="mt-3 flex items-center justify-between text-[10.5px] font-medium text-brand-ink hover:underline">
              Compare plans <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        )}
        <Link href="/contact" className={cn("mt-2 flex items-center gap-2 rounded-lg py-2 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink", collapsed && !mobile ? "justify-center px-1" : "px-2.5")}>
          <LifeBuoy className="h-3.5 w-3.5" /> {(!collapsed || mobile) ? "Help & feedback" : null}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden border-r border-line transition-[width] duration-200 md:block", collapsed ? "w-16" : "w-[232px]")}>
        {sidebar()}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button className="animate-fade-in absolute inset-0 bg-black/45" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <aside className="animate-panel relative h-full w-[276px] border-r border-line bg-surface shadow-lg">{sidebar(true)}</aside>
        </div>
      ) : null}

      <div className={cn("transition-[padding] duration-200", collapsed ? "md:pl-16" : "md:pl-[232px]")}>
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-[var(--header-bg)] px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-2 md:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="md:hidden" aria-label="Contact Book home"><LogoMark size={25} /></Link>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-[12px] sm:flex">
              <Link href="/dashboard" className="text-faint transition-colors hover:text-ink">Workspace</Link>
              <span className="text-line-strong">/</span>
              <span className="truncate font-medium text-ink">{current}</span>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CommandTrigger onClick={() => setCommandOpen(true)} />
            <Link href="/notifications" className="relative inline-flex size-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-2 hover:text-ink" aria-label={notificationCount ? `${notificationCount} unread notifications` : "Notifications"} title="Notifications">
              <Bell className="h-4 w-4" />
              {notificationCount > 0 ? <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand ring-2 ring-[var(--header-bg)]" /> : null}
            </Link>
            <ThemeToggle persist />
            <span className="mx-0.5 h-5 w-px bg-line" />
            <MemberUserMenu name={name} email={email} hasAvatar={hasAvatar} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] px-4 pb-24 pt-5 sm:px-6 sm:py-6 lg:px-8 md:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Mobile primary navigation">
        <div className="flex items-stretch">
          {MOBILE.map((item) => {
            const isActive = active(path, item.href);
            return (
              <Link key={item.href} href={item.href} className={cn("flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[9.5px] font-medium", isActive ? "text-brand-ink" : "text-ink-muted")}>
                <item.icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.1 : 1.8} />
                {item.label}
              </Link>
            );
          })}
          <button onClick={() => setMobileOpen(true)} className="flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[9.5px] font-medium text-ink-muted" aria-label="More navigation">
            <Menu className="h-[18px] w-[18px]" strokeWidth={1.8} /> More
          </button>
        </div>
      </nav>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}

function UsageRow({ label, used, limit }: { label: string; used: number; limit: number }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] text-ink-muted">
        <span>{label}</span>
        <span className="tabular">{used}/{limit}</span>
      </div>
      <Progress className="mt-1" value={used} max={Math.max(1, limit)} tone={limit <= 0 || used >= limit ? "danger" : "brand"} label={`${label} usage`} />
    </div>
  );
}
