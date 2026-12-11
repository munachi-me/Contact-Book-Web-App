import type { Metadata } from "next";
import { MemberPlanUsagePage } from "@/components/member/plan-usage-page";

export const metadata: Metadata = { title: "Plan & usage" };

export default function SettingsPlanPage() {
  return <MemberPlanUsagePage />;
}
