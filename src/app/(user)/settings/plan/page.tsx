import type { Metadata } from "next";
import { UserPlanUsagePage } from "@/components/user/plan-usage-page";

export const metadata: Metadata = { title: "Plan & usage" };

export default function SettingsPlanPage() {
  return <UserPlanUsagePage />;
}
