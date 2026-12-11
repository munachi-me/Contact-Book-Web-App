"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Cake, Check } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

type NotificationRow = { id: string; type: "birthday" | "share_invitation" | "reminder" | "system"; title: string; body: string; resourceId: string | null; readAt: Date | null; createdAt: Date };

export function NotificationList({ notifications }: { notifications: NotificationRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function markRead(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      toast.error("Could not mark notification as read.");
    } finally {
      setBusyId("");
    }
  }
  if (!notifications.length) return <EmptyState icon={Bell} title="You're all caught up" description="Birthday, follow-up, and account updates will appear here." />;
  return (
    <div className="space-y-2">
      {notifications.map((notification) => (
        <Card key={notification.id} className={`flex items-start gap-3 p-3.5 ${notification.readAt ? "opacity-70" : "border-brand/25"}`}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink">{notification.type === "birthday" ? <Cake size={14} /> : <Bell size={14} />}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium text-ink">{notification.title}</p>
            <p className="mt-0.5 text-[11.5px] leading-5 text-ink-muted">{notification.body}</p>
            <p className="mt-1.5 text-[10px] text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.createdAt))}</p>
            {notification.resourceId ? <Link href={`/contacts/${notification.resourceId}`} className="mt-1.5 inline-block text-[10.5px] font-medium text-brand-ink hover:underline">View contact</Link> : null}
          </div>
          {notification.readAt ? <span className="text-success" title="Read"><Check size={15} /></span> : <Button size="xs" variant="ghost" onClick={() => markRead(notification.id)} disabled={busyId === notification.id}>Mark read</Button>}
        </Card>
      ))}
    </div>
  );
}
