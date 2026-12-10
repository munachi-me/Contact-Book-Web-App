import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { isMemberAuthConfigured, isRuntimeDatabaseConfigured } from "@/lib/server-config";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return <AuthCard mode="register" authReady={isMemberAuthConfigured() && isRuntimeDatabaseConfigured()} />;
}
