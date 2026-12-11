import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { savedContactViews } from "@/db/schema";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { savedViewInputSchema } from "@/lib/validation";
import { asc, desc, eq } from "drizzle-orm";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const views = await db.select().from(savedContactViews).where(eq(savedContactViews.ownerId, access.member.id)).orderBy(desc(savedContactViews.isPinned), asc(savedContactViews.name));
    return NextResponse.json({ views });
  } catch (error) {
    return toApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = savedViewInputSchema.parse(await request.json());
    const [view] = await db.insert(savedContactViews).values({ ownerId: access.member.id, name: input.name, filters: input.filters, isPinned: input.isPinned }).returning();
    return NextResponse.json({ view }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) return apiError("A saved view with that name already exists.", 409);
    return toApiError(error);
  }
}
