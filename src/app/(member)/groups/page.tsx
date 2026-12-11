import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, groups } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { GroupCreateForm } from "@/components/member/group-forms";
import { ResourceLimitNotice } from "@/components/subscriptions/usage-components";
import { GroupsManager } from "@/components/member/groups-manager";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { Alert } from "@/components/ui/alert";
import { Sparkles } from "lucide-react";

export default async function GroupsPage() {
  const member = await requireMember();
  const rows = await db.select({ id: groups.id, name: groups.name, description: groups.description, color: groups.color, icon: groups.icon, createdAt: groups.createdAt, contactCount: count(groupMembers.contactId) })
    .from(groups).leftJoin(groupMembers, eq(groupMembers.groupId, groups.id)).where(eq(groups.ownerId, member.id)).groupBy(groups.id).orderBy(groups.name);
  const plan = await getPlanDefinition(member.subscriptionPlan);
  const atLimit = rows.length >= plan.limits.groups;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Organize"
        title="Groups"
        description={`${rows.length} of ${plan.limits.groups} groups used. Bring contacts together and share a group when it makes sense.`}
      />
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5">
        <span className="text-[11.5px] font-medium text-ink-soft">Group capacity</span>
        <Progress value={rows.length} max={Math.max(1, plan.limits.groups)} className="max-w-40 flex-1" label="Groups usage" />
        <span className="tabular text-[11px] text-ink-muted">{rows.length}/{plan.limits.groups}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <GroupsManager rows={rows} />
        </div>
        {!plan.features.groupManagement ? <Alert tone="warning" icon={Sparkles} title="Groups are not available on your current plan">Your existing groups remain accessible. Group creation is disabled by the current plan configuration.</Alert> : atLimit ? <ResourceLimitNotice resource="groups" current={rows.length} limit={plan.limits.groups} planName={plan.name} /> : <GroupCreateForm />}
      </div>
    </PageContainer>
  );
}
