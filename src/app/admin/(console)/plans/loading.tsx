import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPlansLoading() {
  return (
    <div className="page-content" aria-busy="true" aria-label="Loading plans">
      <div className="mb-5 space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-32" />)}</div>
      <div className="space-y-4">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-80" />)}</div>
    </div>
  );
}
