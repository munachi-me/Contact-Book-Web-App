import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";

export async function GET() {
  const admin = await getAdminSession();
  return admin ? NextResponse.json({ username: admin.username, expiresAt: admin.expiresAt }) : NextResponse.json({ authenticated: false }, { status: 401 });
}
