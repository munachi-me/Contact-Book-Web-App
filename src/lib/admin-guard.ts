import "server-only";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";

export async function requireAdminPage() {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function requireAdminApi() {
  const admin = await getAdminSession();
  if (!admin) return { admin: null, response: NextResponse.json({ error: "Administrator authentication required." }, { status: 401 }) } as const;
  return { admin, response: null } as const;
}
