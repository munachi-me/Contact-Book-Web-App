import { and, asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs, contactNotes } from "@/db/schema";
import { getContactAccess } from "@/lib/contacts/repository";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { noteInputSchema } from "@/lib/validation";
import { assertPlanFeature, getMemberPlanDefinition } from "@/lib/subscriptions/plan-service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    const where = resource.permission === "owner"
      ? eq(contactNotes.contactId, contactId)
      : and(eq(contactNotes.contactId, contactId), eq(contactNotes.visibility, "shared"));
    const notes = await db.select().from(contactNotes).where(where).orderBy(asc(contactNotes.createdAt));
    return NextResponse.json({ notes });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const resource = await getContactAccess(contactId, access.member.id);
    if (!resource) return apiError("Contact not found.", 404);
    if (resource.permission !== "owner") return apiError("Only the contact owner can add notes.", 403);
    const plan = await getMemberPlanDefinition(access.member.id);
    assertPlanFeature(plan, "contactNotes");
    const noteInput = noteInputSchema.parse(await request.json());
    const [note] = await db.insert(contactNotes).values({ contactId, ownerId: access.member.id, ...noteInput }).returning();
    await db.insert(activityLogs).values({ userId: access.member.id, action: "note.created", resourceType: "contact_note", resourceId: note?.id, metadata: { visibility: noteInput.visibility } });
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return toApiError(error);
  }
}
