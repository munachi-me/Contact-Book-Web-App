"use client";

import { CircleAlert, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MemberError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page-content">
      <div className="mx-auto mt-16 max-w-md rounded-xl border border-line bg-surface p-8 text-center shadow-sm">
        <span className="mx-auto flex size-10 items-center justify-center rounded-lg bg-danger-soft text-danger"><CircleAlert size={18} /></span>
        <h1 className="mt-4 text-[16px] font-semibold text-ink">This view could not load</h1>
        <p className="mt-1.5 text-[12px] leading-5 text-ink-muted">Your data is safe. Try the request again, or return to the dashboard if the problem continues.</p>
        <div className="mt-5 flex justify-center gap-2"><Button type="button" size="sm" onClick={reset}><RotateCcw size={13} /> Try again</Button><Button asChild size="sm" variant="secondary"><a href="/dashboard">Dashboard</a></Button></div>
      </div>
    </div>
  );
}
