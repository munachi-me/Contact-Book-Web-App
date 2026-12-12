import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";

const favoriteSchema = z.object({ isFavorite: z.boolean() });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const { contactId } = await params;
    const { isFavorite } = favoriteSchema.parse(await request.json());
    const [contact] = await db.update(contacts).set({ isFavorite, updatedAt: new Date() })
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, access.user.id))).returning({ id: contacts.id, isFavorite: contacts.isFavorite });
    return contact ? NextResponse.json({ contact }) : apiError("Contact not found.", 404);
  } catch (error) {
    return toApiError(error);
  }
}
