import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contacts, deletedMemberAuthUsers, users } from "@/db/schema";
import { getMemberAuth } from "@/lib/auth";
import { verifyManagedAuthPassword } from "@/lib/member-identities";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { contactImagePrefix, deleteImageObjects, profileImagePrefix } from "@/lib/storage/images";

const deleteSchema = z.object({ currentPassword: z.string().min(1).max(128), confirmation: z.literal("DELETE") });

export async function DELETE(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member || !access.authUserId) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const { currentPassword } = deleteSchema.parse(await request.json());
    const authResult = await getMemberAuth().deleteUser({ password: currentPassword });
    if (authResult.error) {
      // Managed Auth may not expose its delete-user endpoint. In that case,
      // verify the password independently, then delete the Contact Book profile
      // and tombstone the identity so it cannot recreate a workspace.
      const unsupported = authResult.error.status === 404 || authResult.error.code === "user_not_found";
      if (!unsupported) return apiError("Current password is incorrect or the account could not be deleted.", 400);
      const passwordValid = await verifyManagedAuthPassword({
        email: access.member.email,
        password: currentPassword,
        origin: request.headers.get("origin"),
      });
      if (!passwordValid) return apiError("Current password is incorrect or the account could not be deleted.", 400);
    }

    const [profile] = await db.select({ avatarKey: users.avatarKey }).from(users).where(eq(users.id, access.member.id)).limit(1);
    const contactRows = await db.select({ id: contacts.id, imageKey: contacts.imageKey })
      .from(contacts).where(eq(contacts.ownerId, access.member.id));
    await db.transaction(async (tx) => {
      await tx.insert(deletedMemberAuthUsers).values({ authUserId: access.authUserId! }).onConflictDoNothing();
      await tx.delete(users).where(eq(users.id, access.member!.id));
    });

    await deleteImageObjects([
      { key: profile?.avatarKey, expectedPrefix: profileImagePrefix(access.member.id) },
      ...contactRows.map((contact) => ({ key: contact.imageKey, expectedPrefix: contactImagePrefix(contact.id) })),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return toApiError(error);
  }
}
