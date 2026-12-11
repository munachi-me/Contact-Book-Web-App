import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { savedContactViews } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { savedViewUpdateSchema } from "@/lib/validation";
import { and, eq } from "drizzle-orm";



export async function PATCH(request: NextRequest, { params }: { params: Promise<{ viewId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { viewId } = await params;
    const input = savedViewUpdateSchema.parse(await request.json());
    const [view] = await db.update(savedContactViews).set({ ...input, updatedAt: new Date() }).where(and(eq(savedContactViews.id, viewId), eq(savedContactViews.ownerId, access.member.id))).returning();
    return view ? NextResponse.json({ view }) : apiError("Saved view not found.", 404);
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A saved view with that name already exists.", 409);
    return toApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ viewId: string }> }) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { viewId } = await params;
    const [deleted] = await db.delete(savedContactViews).where(and(eq(savedContactViews.id, viewId), eq(savedContactViews.ownerId, access.member.id))).returning({ id: savedContactViews.id });
    return deleted ? NextResponse.json({ success: true }) : apiError("Saved view not found.", 404);
  } catch (error) {
    return toApiError(error);
  }
}
