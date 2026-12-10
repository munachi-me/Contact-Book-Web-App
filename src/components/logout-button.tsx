"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function MemberLogoutButton() {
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
  return <Button type="button" variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /></Button>;
}

export function AdminLogoutButton() {
  const router = useRouter();
  async function signOut() {
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      router.replace("/admin/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }
  return <Button type="button" variant="ghost" size="icon" onClick={signOut} aria-label="Sign out of admin" title="Sign out"><LogOut size={17} /></Button>;
}
