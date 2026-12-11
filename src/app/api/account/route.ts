import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contacts, users } from "@/db/schema";
import { verifyPassword } from "@/lib/auth";
import { isTrustedAuthRequest } from "@/lib/auth-request";
import { apiError, InvalidJsonBodyError, PayloadTooLargeError, readJsonLimited, toApiError } from "@/lib/http";
import { destroyMemberSession, requireMemberApi } from "@/lib/member-session";
import { contactImagePrefix, deleteImageObjects, profileImagePrefix } from "@/lib/storage/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deleteSchema = z.object({ currentPassword: z.string().min(1).max(128), confirmation: z.literal("DELETE") });

export async function DELETE(request: Request) {
  if (!isTrustedAuthRequest(request)) return apiError("Invalid request origin.", 403);
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);

  try {
    let body: unknown;
    try {
      body = await readJsonLimited<unknown>(request, 16 * 1024);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) return apiError("Account deletion request is too large.", 413);
      if (error instanceof InvalidJsonBodyError) return apiError("Account deletion request must be valid JSON.", 400);
      throw error;
    }

    const { currentPassword } = deleteSchema.parse(body);
    if (!access.member.passwordHash || !(await verifyPassword(currentPassword, access.member.passwordHash))) {
      return apiError("Current password is incorrect or the account could not be deleted.", 400);
    }

    const [profile] = await db.select({ avatarKey: users.avatarKey }).from(users).where(eq(users.id, access.member.id)).limit(1);
    const contactRows = await db.select({ id: contacts.id, imageKey: contacts.imageKey })
      .from(contacts).where(eq(contacts.ownerId, access.member.id));
    await db.delete(users).where(eq(users.id, access.member.id));
    await destroyMemberSession();

    await deleteImageObjects([
      { key: profile?.avatarKey, expectedPrefix: profileImagePrefix(access.member.id) },
      ...contactRows.map((contact) => ({ key: contact.imageKey, expectedPrefix: contactImagePrefix(contact.id) })),
    ]);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}
