import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div className="page-content" aria-busy="true" aria-label="Loading administration">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28" />)}</div>
      <Skeleton className="h-96" />
    </div>
  );
}
