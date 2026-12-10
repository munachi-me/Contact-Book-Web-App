"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function AdminLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Invalid administrator credentials.");
      toast.success("Administrator session started.");
      router.replace("/admin");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="mt-7 space-y-4">
    <div><label htmlFor="admin-username" className="mb-1.5 block text-xs font-semibold text-[#c3cde0]">Username</label><input id="admin-username" name="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required className="h-11 w-full rounded-xl border border-[#354968] bg-[#111c30] px-3.5 text-sm text-white outline-none placeholder:text-[#71809b] focus:border-[#779aff] focus:ring-4 focus:ring-blue-500/15" /></div>
    <div><label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-[#c3cde0]">Password</label><div className="relative"><input id="admin-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} className="h-11 w-full rounded-xl border border-[#354968] bg-[#111c30] px-3.5 pr-12 text-sm text-white outline-none placeholder:text-[#71809b] focus:border-[#779aff] focus:ring-4 focus:ring-blue-500/15" /><button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((current) => !current)} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#95a4ba] hover:bg-[#243451] hover:text-white">{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></div>
    <Button type="submit" size="lg" className="mt-2 w-full bg-[#557fe5] hover:bg-[#6990eb]" disabled={busy}>{busy ? "Checking credentials…" : "Sign in to admin"}{!busy ? <LogIn size={16} /> : null}</Button>
  </form>;
}
