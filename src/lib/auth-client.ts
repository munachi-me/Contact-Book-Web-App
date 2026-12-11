"use client";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  subscriptionPlan: "free" | "plus" | "pro";
  status: "active" | "suspended";
  createdAt: string;
};

type AuthResponse = { user?: AuthUser; error?: string; code?: string };

async function request(path: string, init: RequestInit): Promise<AuthResponse> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
    credentials: "same-origin",
  });
  const data = await response.json().catch(() => ({})) as AuthResponse;
  if (!response.ok) throw new Error(data.error || "We couldn't complete that request. Please try again.");
  return data;
}

export async function registerMember(input: { name: string; email: string; password: string }) {
  return request("/api/auth/register", { method: "POST", body: JSON.stringify(input) });
}

export async function loginMember(input: { email: string; password: string }) {
  return request("/api/auth/login", { method: "POST", body: JSON.stringify(input) });
}

export async function logoutMember() {
  return request("/api/auth/logout", { method: "POST", body: "{}" });
}

export async function getCurrentAuthUser() {
  return request("/api/auth/me", { method: "GET" });
}

export async function completeCredentialSetup(input: { token: string; password: string }) {
  return request("/api/auth/setup", { method: "POST", body: JSON.stringify(input) });
}

