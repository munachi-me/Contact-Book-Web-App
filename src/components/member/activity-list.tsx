import Link from "next/link";
import { Activity, ArrowUpRight, Building2, Folder, Share2, StickyNote, UserRound, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { activityActionLabel, activityResourceLabel } from "@/lib/activity";

type ActivityRow = { id: string; action: string; resourceType: string; resourceId: string | null; createdAt: Date; metadata: Record<string, unknown> };

const RESOURCE_ICONS = {
  contact: Users,
  contact_bulk: Users,
  group: Folder,
  company: Building2,
  contact_note: StickyNote,
  share: Share2,
  user: UserRound,
} as const;

const RESOURCE_HREFS: Record<string, string> = {
  contact: "/contacts",
  group: "/groups",
  company: "/companies",
};

export function ActivityList({ entries }: { entries: ActivityRow[] }) {
  if (!entries.length) return <EmptyState icon={Activity} title="No recent activity" description="Your contact and sharing updates will appear here." />;
  return (
    <Card className="overflow-hidden">
      <div className="divide-y divide-line">
        {entries.map((entry) => {
          const Icon = RESOURCE_ICONS[entry.resourceType as keyof typeof RESOURCE_ICONS] ?? Activity;
          const href = entry.resourceId ? `${RESOURCE_HREFS[entry.resourceType] ?? ""}/${entry.resourceId}` : null;
          const count = typeof entry.metadata.count === "number" ? entry.metadata.count : null;
          const visibility = entry.metadata.visibility === "private" ? "Private" : entry.metadata.visibility === "shared" ? "Shared" : null;
          return (
            <div key={entry.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Icon size={14} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-ink">{activityActionLabel(entry.action)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{activityResourceLabel(entry.resourceType)}</Badge>
                  {count ? <span className="text-[10.5px] text-ink-muted">{count} record{count === 1 ? "" : "s"}</span> : null}
                  {visibility ? <Badge variant={visibility === "Private" ? "neutral" : "brand"}>{visibility}</Badge> : null}
                  {href ? (
                    <Link href={href} className="inline-flex items-center gap-1 text-[10.5px] font-medium text-brand-ink hover:underline">
                      Open {activityResourceLabel(entry.resourceType).toLowerCase()} <ArrowUpRight size={10} />
                    </Link>
                  ) : null}
                </div>
              </div>
              <time className="shrink-0 text-[10px] text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(entry.createdAt)}</time>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
