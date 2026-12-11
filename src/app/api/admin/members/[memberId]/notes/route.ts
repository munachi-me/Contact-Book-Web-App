import { and, count, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, contactNotes, contacts, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { noteInputSchema, paginationSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertPlanFeature, getMemberPlanDefinition } from "@/lib/subscriptions/plan-service";

const createSchema = noteInputSchema.extend({ contactId: z.string().uuid() });

export async function GET(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const [member] = await db.select({ id: users.id }).from(users).where(eq(users.id, memberId)).limit(1);
    if (!member) return apiError("Member not found.", 404);
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const where = and(eq(contactNotes.ownerId, memberId), eq(contacts.ownerId, memberId));
    const [total, notes] = await Promise.all([
      db.select({ value: count() }).from(contactNotes).innerJoin(contacts, eq(contacts.id, contactNotes.contactId)).where(where),
      db.select({
        id: contactNotes.id, contactId: contactNotes.contactId, content: contactNotes.content,
        visibility: contactNotes.visibility, createdAt: contactNotes.createdAt, updatedAt: contactNotes.updatedAt,
        contactName: contacts.displayName, contactFirstName: contacts.firstName, contactLastName: contacts.lastName,
      }).from(contactNotes).innerJoin(contacts, eq(contacts.id, contactNotes.contactId))
        .where(where).orderBy(desc(contactNotes.updatedAt)).limit(pageSize).offset((page - 1) * pageSize),
    ]);
    const privateCount = notes.filter((note) => note.visibility === "private").length;
    if (privateCount) {
      await db.insert(adminAuditLogs).values({
        adminUsername: access.admin.username,
        action: "private_note.viewed",
        resourceType: "member_notes",
        resourceId: memberId,
        affectedMemberId: memberId,
        metadata: { privateNotesReturned: privateCount, page },
      });
    }
    return NextResponse.json({ notes, total: Number(total[0]?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { memberId } = await params;
    const plan = await getMemberPlanDefinition(memberId);
    assertPlanFeature(plan, "contactNotes");
    const input = createSchema.parse(await request.json());
    const [contact] = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, input.contactId), eq(contacts.ownerId, memberId))).limit(1);
    if (!contact) return apiError("Contact does not belong to this member.", 404);
    const [note] = await db.insert(contactNotes).values({ contactId: input.contactId, ownerId: memberId, content: input.content, visibility: input.visibility }).returning();
    await recordAdminAction({ adminUsername: access.admin.username, action: input.visibility === "private" ? "private_note.created" : "note.created", resourceType: "contact_note", resourceId: note?.id, affectedMemberId: memberId, metadata: { visibility: input.visibility } });
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
