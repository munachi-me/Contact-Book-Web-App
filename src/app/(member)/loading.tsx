import { Skeleton } from "@/components/ui/skeleton";

export default function MemberLoading() {
  return (
    <div className="page-content" aria-busy="true" aria-label="Loading workspace">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-7 w-56" /><Skeleton className="h-4 w-80 max-w-full" /></div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-24" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Skeleton className="h-80" />
        <div className="space-y-4"><Skeleton className="h-36" /><Skeleton className="h-40" /></div>
      </div>
    </div>
  );
}
