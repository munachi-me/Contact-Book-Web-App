"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  BriefcaseBusiness,
  Cake,
  ContactRound,
  FileInput,
  LayoutDashboard,
  Settings2,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; icon: typeof Users; mobileHide?: boolean };
type NavGroup = { label: string; items: Item[] };

const memberGroups: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/contacts", label: "Contacts", icon: ContactRound },
      { href: "/groups", label: "Groups", icon: UsersRound },
      { href: "/companies", label: "Companies", icon: BriefcaseBusiness, mobileHide: true },
    ],
  },
  {
    label: "Relationships",
    items: [
      { href: "/birthdays", label: "Birthdays", icon: Cake },
      { href: "/shared/with-me", label: "Shared", icon: Share2, mobileHide: true },
      { href: "/invitations", label: "Invitations", icon: ArrowLeftRight, mobileHide: true },
    ],
  },
  {
    label: "Data",
    items: [
      { href: "/import-export", label: "Import & export", icon: FileInput, mobileHide: true },
      { href: "/activity", label: "Activity", icon: Activity, mobileHide: true },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/plans", label: "Plan & usage", icon: Sparkles, mobileHide: true },
      { href: "/settings", label: "Settings", icon: Settings2 },
    ],
  },
];

const adminGroups: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/members", label: "Members", icon: Users },
      { href: "/admin/subscriptions", label: "Subscriptions", icon: Sparkles },
    ],
  },
  {
    label: "Resources",
    items: [
      { href: "/admin/contacts", label: "Contacts", icon: ContactRound, mobileHide: true },
      { href: "/admin/groups", label: "Groups", icon: UsersRound, mobileHide: true },
      { href: "/admin/companies", label: "Companies", icon: BriefcaseBusiness, mobileHide: true },
      { href: "/admin/sharing", label: "Sharing", icon: Share2, mobileHide: true },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/activity", label: "Audit log", icon: Activity },
      { href: "/admin/settings", label: "Settings", icon: Settings2 },
    ],
  },
];

function isActive(pathname: string, href: string, admin: boolean) {
  const root = admin ? "/admin" : "/dashboard";
  if (href === root) return pathname === href;
  if (href === "/shared/with-me") return pathname.startsWith("/shared");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, pathname, admin = false }: { item: Item; pathname: string; admin?: boolean }) {
  const active = isActive(pathname, item.href, admin);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.label}
      data-mobile={item.mobileHide ? "hide" : undefined}
      className={cn(
        "sidebar-nav-link group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12.5px] font-medium transition-colors",
        admin
          ? active
            ? "bg-white/10 text-white"
            : "text-white/55 hover:bg-white/[0.08] hover:text-white/90"
          : active
            ? "bg-surface-2 text-ink"
            : "text-ink-muted hover:bg-surface-2/70 hover:text-ink",
      )}
    >
      {!admin && active ? <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-brand" /> : null}
      <Icon className={cn("shrink-0", active && !admin ? "text-brand" : "")} size={16} strokeWidth={active ? 2 : 1.8} />
      <span className="sidebar-label truncate" data-mobile={item.mobileHide ? "hide" : undefined}>
        {item.label}
      </span>
      {admin && active ? <span className="ml-auto size-1 rounded-full bg-[#3ad4a7]" /> : null}
    </Link>
  );
}

function NavGroups({ groups, pathname, admin }: { groups: NavGroup[]; pathname: string; admin?: boolean }) {
  return (
    <nav className={cn("sidebar-nav flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4", admin ? "scrollbar-subtle" : "scrollbar-subtle")} aria-label={admin ? "Administrator navigation" : "Member navigation"}>
      {groups.map((group) => (
        <div key={group.label} className="sidebar-nav-group">
          <p className={cn("sidebar-section-label mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em]", admin ? "text-white/30" : "text-ink-muted/75")}>
            {group.label}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} admin={admin} />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function MemberSidebar({ name, email, hasAvatar = false }: { name: string; email: string; hasAvatar?: boolean }) {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <Link href="/dashboard" className="sidebar-brand flex h-16 shrink-0 items-center border-b border-line px-5">
        <Logo size={27} />
      </Link>
      <NavGroups groups={memberGroups} pathname={pathname} />
      <div className="sidebar-footer border-t border-line p-2.5">
        <Link href="/settings/profile" className="flex items-center gap-2.5 rounded-md p-2 transition-colors hover:bg-surface-2">
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-[10px] font-semibold text-ink-soft">
            {hasAvatar ? <Image src="/api/account/image" alt="" width={32} height={32} unoptimized className="size-full object-cover" /> : name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <span className="sidebar-wordmark min-w-0 flex-1">
            <strong className="block truncate text-[12px] font-medium text-ink">{name}</strong>
            <small className="sidebar-meta block truncate text-[10.5px] text-ink-muted">{email}</small>
          </span>
        </Link>
      </div>
    </aside>
  );
}

export function AdminSidebar({ username }: { username: string }) {
  const pathname = usePathname();
  return (
    <aside className="sidebar admin-sidebar">
      <Link href="/admin" className="sidebar-brand flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Logo size={27} tone="inverse" subtitle="Platform console" />
      </Link>
      <div className="mx-3 mt-4 flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-2">
        <ShieldCheck size={14} className="shrink-0 text-[#3ad4a7]" />
        <span className="sidebar-wordmark text-[10.5px] font-medium tracking-[0.02em] text-white/60">Administrator environment</span>
      </div>
      <NavGroups groups={adminGroups} pathname={pathname} admin />
      <div className="sidebar-footer border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-md px-1 py-1">
          <span className="flex size-7 items-center justify-center rounded-md bg-white/10 text-[10px] font-semibold text-white/80">
            {username.slice(0, 2).toUpperCase()}
          </span>
          <span className="sidebar-wordmark min-w-0">
            <strong className="block truncate text-[11.5px] font-medium text-white/90">{username}</strong>
            <small className="block text-[10px] text-white/40">Signed in</small>
          </span>
        </div>
      </div>
    </aside>
  );
}
