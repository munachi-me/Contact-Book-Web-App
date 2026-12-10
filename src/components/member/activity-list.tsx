import { Activity, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";

type ActivityRow = { id: string; action: string; resourceType: string; resourceId: string | null; createdAt: Date; metadata: Record<string, unknown> };

export function ActivityList({ entries }: { entries: ActivityRow[] }) {
  if (!entries.length) return <EmptyState icon={Activity} title="No recent activity" description="Your contact and sharing updates will appear here." />;
  return <Card className="overflow-hidden"><div className="divide-y divide-[var(--border)]">{entries.map((entry) => <div key={entry.id} className="flex items-start gap-3 px-5 py-4"><span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><Activity size={16} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold capitalize">{entry.action.replaceAll(".", " ").replaceAll("_", " ")}</p><div className="mt-1.5 flex flex-wrap items-center gap-2"><Badge variant="outline">{entry.resourceType.replaceAll("_", " ")}</Badge>{entry.resourceId ? <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted)]">Reference {entry.resourceId.slice(0, 8)} <ArrowUpRight size={11} /></span> : null}</div></div><time className="shrink-0 text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(entry.createdAt)}</time></div>)}</div></Card>;
}
