import { Skeleton } from "@/components/ui/skeleton";

export default function ContactsLoading() {
  return (
    <div className="page-content" aria-busy="true" aria-label="Loading contacts">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-7 w-44" /><Skeleton className="h-4 w-72 max-w-full" /></div><Skeleton className="h-9 w-32" /></div>
      <Skeleton className="mb-4 h-20" />
      <div className="space-y-2">{Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-14" />)}</div>
    </div>
  );
}
