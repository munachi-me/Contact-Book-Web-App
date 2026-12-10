import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contactNotes } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { noteInputSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ contactId: string; noteId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId, noteId } = await params;
    const data = noteInputSchema.parse(await request.json());
    const [note] = await db.update(contactNotes).set({ ...data, updatedAt: new Date() })
      .where(and(eq(contactNotes.id, noteId), eq(contactNotes.contactId, contactId), eq(contactNotes.ownerId, access.member.id))).returning();
    if (!note) return apiError("Note not found or not owned by you.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "note.updated", resourceType: "contact_note", resourceId: note.id, metadata: { visibility: data.visibility } });
    return NextResponse.json({ note });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ contactId: string; noteId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId, noteId } = await params;
    const [note] = await db.delete(contactNotes).where(and(eq(contactNotes.id, noteId), eq(contactNotes.contactId, contactId), eq(contactNotes.ownerId, access.member.id))).returning({ id: contactNotes.id });
    if (!note) return apiError("Note not found or not owned by you.", 404);
    await db.insert(activityLogs).values({ userId: access.member.id, action: "note.deleted", resourceType: "contact_note", resourceId: note.id });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
