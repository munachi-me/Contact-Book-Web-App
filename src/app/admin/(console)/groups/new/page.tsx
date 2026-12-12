import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { UsersRound } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin-guard";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { AdminGroupCreateForm } from "@/components/admin/group-create-form";
import { ResourceOwnerPicker } from "@/components/admin/resource-owner-picker";

export const metadata: Metadata = { title: "Create group · Admin" };

export default async function AdminNewGroupPage({ searchParams }: { searchParams: Promise<{ userId?: string }> }) {
  await requireAdminPage(); const { userId } = await searchParams;
  const userRows = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).orderBy(asc(users.name));
  const selected = userRows.find((user) => user.id === userId);
  return <PageContainer><PageHeader eyebrow="Cross-user records" title="Create group" icon={UsersRound} description="Create an owner-controlled group in a user’s workspace." />{selected ? <AdminGroupCreateForm users={userRows} initialUserId={selected.id} /> : <ResourceOwnerPicker users={userRows} selectedId={userId} action="/admin/groups/new" title="Choose group owner" />}</PageContainer>;
}
