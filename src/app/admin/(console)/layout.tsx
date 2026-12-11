import { ShieldCheck } from "lucide-react";
import { AdminSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminLogoutButton } from "@/components/logout-button";
import { requireAdminPage } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const admin = await requireAdminPage();
  return (
    <div className="app-shell admin-shell">
      <AdminSidebar username={admin.username} />
      <div className="app-main">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-line bg-[var(--header-bg)] px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface text-brand">
              <ShieldCheck size={14} />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Operations</p>
              <p className="truncate text-[12px] font-medium text-ink">Platform administration</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="mr-1 hidden items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[10.5px] font-medium text-ink-muted sm:inline-flex">
              <span className="size-1.5 rounded-full bg-success" /> {admin.username}
            </span>
            <ThemeToggle />
            <AdminLogoutButton />
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
