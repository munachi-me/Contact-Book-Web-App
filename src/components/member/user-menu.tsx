"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LogOut, Palette, Settings2, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function MemberUserMenu({ name, email, hasAvatar = false }: { name: string; email: string; hasAvatar?: boolean }) {
  const router = useRouter();
  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message);
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex items-center gap-2 rounded-md p-0.5 pr-1.5 transition hover:bg-surface-2" aria-label="Account menu">
          {hasAvatar ? (
            <Image src="/api/account/image" alt="" width={28} height={28} unoptimized className="size-7 rounded-full border border-line object-cover" />
          ) : (
            <Avatar name={name} size="xs" />
          )}
          <span className="hidden max-w-28 truncate text-[12px] font-medium text-ink-soft md:block">{name.split(" ")[0]}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel className="normal-case tracking-normal">
          <span className="block text-[12px] font-semibold text-ink">{name}</span>
          <span className="block truncate text-[10.5px] font-normal text-ink-muted">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/profile"><UserRound size={14} /> Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings/preferences"><Palette size={14} /> Preferences</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/plans"><Sparkles size={14} /> Plan &amp; usage</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings"><Settings2 size={14} /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut} className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger">
          <LogOut size={14} /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
