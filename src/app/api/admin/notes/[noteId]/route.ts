import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contactNotes } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminAction } from "@/lib/admin-audit";
import { noteInputSchema } from "@/lib/validation";
import { apiError, toApiError } from "@/lib/http";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ noteId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { noteId } = await params;
    const [existing] = await db.select({ ownerId: contactNotes.ownerId, visibility: contactNotes.visibility }).from(contactNotes).where(eq(contactNotes.id, noteId)).limit(1);
    if (!existing) return apiError("Note not found.", 404);
    const data = noteInputSchema.parse(await request.json());
    const [note] = await db.update(contactNotes).set({ ...data, updatedAt: new Date() }).where(eq(contactNotes.id, noteId)).returning();
    await recordAdminAction({ adminUsername: access.admin.username, action: existing.visibility === "private" ? "private_note.modified" : "note.modified", resourceType: "contact_note", resourceId: noteId, affectedMemberId: existing.ownerId, metadata: { previousVisibility: existing.visibility, visibility: data.visibility } });
    return NextResponse.json({ note });
  } catch (error) {
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ noteId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { noteId } = await params;
    const [note] = await db.delete(contactNotes).where(eq(contactNotes.id, noteId)).returning({ id: contactNotes.id, ownerId: contactNotes.ownerId, visibility: contactNotes.visibility });
    if (!note) return apiError("Note not found.", 404);
    await recordAdminAction({ adminUsername: access.admin.username, action: note.visibility === "private" ? "private_note.deleted" : "note.deleted", resourceType: "contact_note", resourceId: noteId, affectedMemberId: note.ownerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
