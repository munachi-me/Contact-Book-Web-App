import { and, count, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, contactNotes, contacts, users } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { noteInputSchema, paginationSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";
import { assertPlanFeature, getUserPlanDefinition } from "@/lib/subscriptions/plan-service";

const createSchema = noteInputSchema.extend({ contactId: z.string().uuid() });

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return apiError("User not found.", 404);
    const query = request.nextUrl.searchParams;
    const { page, pageSize } = paginationSchema.parse({ page: query.get("page") ?? 1, pageSize: query.get("pageSize") ?? 25 });
    const where = and(eq(contactNotes.ownerId, userId), eq(contacts.ownerId, userId));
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
        resourceType: "user_notes",
        resourceId: userId,
        affectedUserId: userId,
        metadata: { privateNotesReturned: privateCount, page },
      });
    }
    return NextResponse.json({ notes, total: Number(total[0]?.value ?? 0), page, pageSize });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { userId } = await params;
    const plan = await getUserPlanDefinition(userId);
    assertPlanFeature(plan, "contactNotes");
    const input = createSchema.parse(await request.json());
    const [contact] = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, input.contactId), eq(contacts.ownerId, userId))).limit(1);
    if (!contact) return apiError("Contact does not belong to this user.", 404);
    const [note] = await db.insert(contactNotes).values({ contactId: input.contactId, ownerId: userId, content: input.content, visibility: input.visibility }).returning();
    await recordAdminAction({ adminUsername: access.admin.username, action: input.visibility === "private" ? "private_note.created" : "note.created", resourceType: "contact_note", resourceId: note?.id, affectedUserId: userId, metadata: { visibility: input.visibility } });
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
