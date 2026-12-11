"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";

export function MemberSearch() {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form action="/contacts" method="get" className="relative hidden w-full max-w-xs md:block" role="search">
      <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input
        ref={inputRef}
        name="q"
        placeholder="Search contacts…"
        aria-label="Search contacts"
        className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-12 text-[12.5px] text-ink shadow-xs outline-none transition placeholder:text-ink-muted/80 hover:border-line-strong focus:border-brand-ink focus:ring-4 focus:ring-brand/15"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9.5px] text-ink-muted">⌘K</kbd>
    </form>
  );
}
