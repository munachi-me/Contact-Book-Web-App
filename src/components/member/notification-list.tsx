"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Cake, Check } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

type NotificationRow = { id: string; type: "birthday" | "share_invitation" | "system"; title: string; body: string; resourceId: string | null; readAt: Date | null; createdAt: Date };

export function NotificationList({ notifications }: { notifications: NotificationRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function markRead(id: string) {
    setBusyId(id);
    try { const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" }); if (!response.ok) throw new Error(); router.refresh(); }
    catch { toast.error("Could not mark notification as read."); }
    finally { setBusyId(""); }
  }
  if (!notifications.length) return <EmptyState icon={Bell} title="You're all caught up" description="Birthday reminders and account updates will appear here." />;
  return <div className="space-y-2">{notifications.map((notification) => <Card key={notification.id} className={`flex items-start gap-4 p-4 ${notification.readAt ? "opacity-75" : "border-[color-mix(in_srgb,var(--accent)_30%,var(--border))]"}`}><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">{notification.type === "birthday" ? <Cake size={17} /> : <Bell size={17} />}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{notification.title}</p><p className="mt-1 text-xs leading-5 text-[var(--muted)]">{notification.body}</p><p className="mt-2 text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.createdAt))}</p>{notification.resourceId ? <Link href={`/contacts/${notification.resourceId}`} className="mt-2 inline-block text-[11px] font-semibold text-[var(--accent)] hover:underline">View contact</Link> : null}</div>{notification.readAt ? <span className="text-[var(--success)]" title="Read"><Check size={17} /></span> : <Button size="sm" variant="ghost" onClick={() => markRead(notification.id)} disabled={busyId === notification.id}>Mark read</Button>}</Card>)}</div>;
}
