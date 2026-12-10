import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { isMemberAuthConfigured, isRuntimeDatabaseConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/admin") ? next : "/dashboard";
  return <AuthCard mode="login" nextPath={nextPath} authReady={isMemberAuthConfigured() && isRuntimeDatabaseConfigured()} />;
}
