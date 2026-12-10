"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Activity, ArrowLeftRight, BriefcaseBusiness, Cake, ContactRound, FileInput, LayoutDashboard, Settings2, Share2, ShieldCheck, Sparkles, Users, UsersRound, Workflow } from "lucide-react";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; icon: typeof Users; mobileHide?: boolean };

const memberItems: Item[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/contacts", label: "Contacts", icon: ContactRound },
  { href: "/groups", label: "Groups", icon: UsersRound },
  { href: "/companies", label: "Companies", icon: BriefcaseBusiness, mobileHide: true },
  { href: "/birthdays", label: "Birthdays", icon: Cake },
  { href: "/shared/with-me", label: "Shared", icon: Share2, mobileHide: true },
  { href: "/invitations", label: "Invitations", icon: ArrowLeftRight, mobileHide: true },
  { href: "/import-export", label: "Import & export", icon: FileInput, mobileHide: true },
  { href: "/activity", label: "Activity", icon: Activity, mobileHide: true },
  { href: "/plans", label: "Plan & usage", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

const adminItems: Item[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/members", label: "Members", icon: Users },
  { href: "/admin/subscriptions", label: "Plans & usage", icon: Sparkles },
  { href: "/admin/contacts", label: "Contacts", icon: ContactRound, mobileHide: true },
  { href: "/admin/groups", label: "Groups", icon: UsersRound, mobileHide: true },
  { href: "/admin/companies", label: "Companies", icon: BriefcaseBusiness, mobileHide: true },
  { href: "/admin/sharing", label: "Sharing", icon: Share2, mobileHide: true },
  { href: "/admin/activity", label: "Audit log", icon: Activity },
  { href: "/admin/settings", label: "Admin settings", icon: Settings2 },
];

function NavLink({ item, pathname, admin = false }: { item: Item; pathname: string; admin?: boolean }) {
  const active = item.href === "/admin" || item.href === "/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.label}
      data-mobile={item.mobileHide ? "hide" : undefined}
      className={cn(
        "sidebar-nav-link group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
        admin
          ? active ? "bg-[#273858] text-white" : "text-[#a8b4c9] hover:bg-[#1d2b46] hover:text-white"
          : active ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--sidebar-text)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
      )}
    >
      <Icon className="shrink-0" size={18} strokeWidth={1.85} />
      <span className="sidebar-label" data-mobile={item.mobileHide ? "hide" : undefined}>{item.label}</span>
      {active ? <span className={cn("ml-auto h-1.5 w-1.5 rounded-full", admin ? "bg-[#88a8ff]" : "bg-[var(--accent)]")} /> : null}
    </Link>
  );
}

export function MemberSidebar({ name, email, hasAvatar = false }: { name: string; email: string; hasAvatar?: boolean }) {
  const pathname = usePathname();
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <aside className="member-sidebar">
      <Link href="/dashboard" className="sidebar-brand flex items-center gap-3 px-6 py-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white"><ContactRound size={19} /></span>
        <span className="sidebar-wordmark leading-tight"><strong className="block text-sm font-bold tracking-tight">Contact Book</strong><small className="mt-0.5 block text-[10px] text-[var(--muted)]">Your people, organized</small></span>
      </Link>
      <div className="sidebar-section-label px-6 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[var(--muted)]">Workspace</div>
      <nav className="sidebar-nav scrollbar-subtle flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-4" aria-label="Member navigation">
        {memberItems.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}
      </nav>
      <div className="sidebar-footer border-t border-[var(--border)] p-4">
        <Link href="/settings/profile" className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[var(--surface-muted)]">
          <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">{hasAvatar ? <Image src="/api/account/image" alt="" width={36} height={36} unoptimized className="size-full object-cover" /> : initials || "CB"}</span>
          <span className="sidebar-wordmark min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{name}</strong><small className="block truncate text-[10px] text-[var(--muted)]">{email}</small></span>
        </Link>
      </div>
    </aside>
  );
}

export function AdminSidebar({ username }: { username: string }) {
  const pathname = usePathname();
  return (
    <aside className="admin-sidebar">
      <Link href="/admin" className="sidebar-brand flex items-center gap-3 border-b border-[#21304e] px-6 py-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#436fdd] text-white"><ShieldCheck size={19} /></span>
        <span className="sidebar-wordmark leading-tight"><strong className="block text-sm font-bold tracking-tight">Contact Book</strong><small className="mt-0.5 block text-[10px] text-[#8796b1]">Platform console</small></span>
      </Link>
      <div className="sidebar-section-label px-6 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#7182a0]">Administration</div>
      <nav className="sidebar-nav scrollbar-subtle flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-4" aria-label="Administrator navigation">
        {adminItems.map((item) => <NavLink key={item.href} item={item} pathname={pathname} admin />)}
      </nav>
      <div className="sidebar-footer border-t border-[#21304e] p-4">
        <div className="flex items-center gap-3 rounded-xl p-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#253656] text-[#a8c1ff]"><Workflow size={17} /></span>
          <span className="sidebar-wordmark"><strong className="block text-xs font-semibold text-white">{username}</strong><small className="block text-[10px] text-[#8796b1]">Environment admin</small></span>
        </div>
      </div>
    </aside>
  );
}
