"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BriefcaseBusiness,
  Cake,
  ContactRound,
  FileInput,
  LayoutDashboard,
  Plus,
  Search,
  Settings2,
  Share2,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/cn";

type ContactResult = { id: string; displayName: string | null; firstName: string; lastName: string | null; jobTitle: string | null };

const PAGES = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Contacts", href: "/contacts", icon: ContactRound },
  { label: "Add a contact", href: "/contacts/new", icon: Plus },
  { label: "Groups", href: "/groups", icon: UsersRound },
  { label: "Companies", href: "/companies", icon: BriefcaseBusiness },
  { label: "Birthdays", href: "/birthdays", icon: Cake },
  { label: "Shared contacts", href: "/shared/with-me", icon: Share2 },
  { label: "Invitations", href: "/invitations", icon: Share2 },
  { label: "Import & export", href: "/import-export", icon: FileInput },
  { label: "Plan & usage", href: "/settings/plan", icon: Plus },
  { label: "Settings", href: "/settings", icon: Settings2 },
];

type Item = { key: string; label: string; href: string; hint?: string; icon: typeof ContactRound; contact?: boolean };

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<ContactResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setQuery("");
      setActive(0);
      setContacts([]);
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/contacts?q=${encodeURIComponent(query.trim())}&pageSize=6`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : { contacts: [] }))
        .then((data) => setContacts((data.contacts ?? []).slice(0, 6)))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 180);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [open, query]);

  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PAGES.filter((page) => !q || page.label.toLowerCase().includes(q)).slice(0, 7);
  }, [query]);

  const items = useMemo<Item[]>(
    () => [
      ...pages.map((page) => ({ key: page.href, label: page.label, href: page.href, icon: page.icon, hint: "Go to" })),
      ...contacts.map((contact) => {
        const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
        return { key: contact.id, label: name, href: `/contacts/${contact.id}`, hint: contact.jobTitle || "Contact", icon: ContactRound, contact: true };
      }),
    ],
    [pages, contacts],
  );

  const safeActive = items.length ? Math.min(active, items.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((value) => (items.length ? (value + 1) % items.length : 0));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((value) => (items.length ? (value - 1 + items.length) % items.length : 0));
      }
      if (event.key === "Enter" && items[safeActive]) {
        event.preventDefault();
        onClose();
        router.push(items[safeActive].href);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, items, safeActive, active, onClose, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[10vh] sm:pt-[13vh]" role="dialog" aria-modal="true" aria-label="Search Contact Book">
      <button className="animate-fade-in absolute inset-0 bg-black/40 backdrop-blur-[2px]" aria-label="Close search" onClick={onClose} />
      <div className="animate-scale-in relative w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
        <div className="flex items-center gap-2.5 border-b border-line px-3.5">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              setActive(0);
              if (value.trim().length < 2) {
                setContacts([]);
                setLoading(false);
              }
            }}
            placeholder="Search contacts and pages…"
            className="h-11 w-full bg-transparent text-[13px] text-ink placeholder:text-faint focus:outline-none"
          />
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">esc</kbd>
        </div>
        <div className="max-h-[56vh] overflow-y-auto p-1.5">
          {pages.length > 0 ? (
            <>
              <p className="px-2 pb-1 pt-2 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-ink-muted">Go to</p>
              {pages.map((page, index) => (
                <button
                  key={page.href}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => {
                    onClose();
                    router.push(page.href);
                  }}
                  className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[12.5px] text-ink transition-colors", safeActive === index ? "bg-surface-2" : "hover:bg-surface-2/70")}
                >
                  <page.icon className="h-3.5 w-3.5 text-ink-muted" />
                  <span className="min-w-0 flex-1 truncate">{page.label}</span>
                  <ArrowRight className="h-3 w-3 text-faint" />
                </button>
              ))}
            </>
          ) : null}
          {contacts.length > 0 ? (
            <>
              <p className="px-2 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-ink-muted">Contacts</p>
              {contacts.map((contact, contactIndex) => {
                const index = pages.length + contactIndex;
                const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
                return (
                  <button
                    key={contact.id}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => {
                      onClose();
                      router.push(`/contacts/${contact.id}`);
                    }}
                    className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[12.5px] text-ink transition-colors", safeActive === index ? "bg-surface-2" : "hover:bg-surface-2/70")}
                  >
                    <ContactRound className="h-3.5 w-3.5 text-ink-muted" />
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <span className="max-w-32 truncate text-[10px] text-faint">{contact.jobTitle || "Contact"}</span>
                  </button>
                );
              })}
            </>
          ) : null}
          {loading ? <p className="px-2 py-6 text-center text-[12px] text-ink-muted">Searching contacts…</p> : null}
          {!loading && items.length === 0 ? <p className="px-2 py-8 text-center text-[12px] text-ink-muted">No matches for “{query}”.</p> : null}
        </div>
        <div className="flex items-center justify-between border-t border-line bg-surface-2/40 px-3.5 py-2 text-[10px] text-faint">
          <span>Jump to a page or contact</span>
          <span>↑↓ to move · ↵ to open</span>
        </div>
      </div>
    </div>
  );
}

export function CommandTrigger({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[12px] text-faint shadow-xs transition-colors hover:border-line-strong hover:text-ink-muted",
        className,
      )}
      aria-label="Open search"
    >
      <Search className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Search…</span>
      <kbd className="ml-1 hidden items-center rounded border border-line bg-surface-2 px-1 py-0.5 font-mono text-[9px] sm:inline-flex">⌘K</kbd>
    </button>
  );
}
