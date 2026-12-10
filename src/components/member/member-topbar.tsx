import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { MemberLogoutButton } from "@/components/logout-button";

export function MemberTopbar({ name }: { name: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--page)_92%,transparent)] px-5 backdrop-blur-xl sm:px-8">
      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <span className="hidden sm:inline">Workspace</span><ChevronRight size={13} className="hidden sm:block" />
        <span className="font-semibold text-[var(--text)]">Welcome back, {name.split(" ")[0]}</span>
      </div>
      <div className="flex items-center gap-1">
        <Link href="/notifications" className="inline-flex size-10 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]" aria-label="View notifications" title="Notifications"><Bell size={18} /></Link>
        <ThemeToggle persist />
        <span className="mx-1 h-6 w-px bg-[var(--border)]" />
        <MemberLogoutButton />
      </div>
    </header>
  );
}
