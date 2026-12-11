import type { Metadata } from "next";
import { GitMerge } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { findDuplicateSuggestions } from "@/lib/contacts/duplicates";
import { findRecentMerges } from "@/lib/contacts/merge";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { DuplicateReview } from "@/components/member/duplicate-review";

export const metadata: Metadata = { title: "Duplicate review" };

export default async function DuplicateReviewPage() {
  const member = await requireMember();
  const [suggestions, recentMerges] = await Promise.all([findDuplicateSuggestions(member.id), findRecentMerges(member.id)]);
  return <PageContainer><PageHeader eyebrow="Data quality" title="Duplicate review" icon={GitMerge} description="Compare likely duplicates side by side, merge safely, or keep both. Similar names alone are never treated as duplicates." /><DuplicateReview suggestions={suggestions} recentMerges={recentMerges} /></PageContainer>;
}
