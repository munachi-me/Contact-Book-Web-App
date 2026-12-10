"use client";

import { Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ persist = false }: { persist?: boolean }) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark" || (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  async function toggleTheme() {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    if (persist) {
      try {
        const response = await fetch("/api/settings/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: next }) });
        if (!response.ok) toast.error("Could not save the theme preference.");
      } catch { toast.error("Could not save the theme preference."); }
    }
  }
  return <Button type="button" variant="ghost" size="icon" onClick={toggleTheme} aria-label={`Switch to ${isDark ? "light" : "dark"} mode`} title={`Switch to ${isDark ? "light" : "dark"} mode`}>
    {isDark ? <Sun size={18} /> : <Moon size={18} />}
  </Button>;
}
