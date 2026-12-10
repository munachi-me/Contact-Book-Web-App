"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { IMAGE_UPLOAD_LIMIT_BYTES, IMAGE_UPLOAD_LIMIT_LABEL } from "@/lib/subscriptions/plans";
import { Input } from "@/components/ui/input";

export function ProfileImageManager({ hasImage: initialHasImage, storageEnabled }: { hasImage: boolean; storageEnabled: boolean }) {
  const router = useRouter();
  const [hasImage, setHasImage] = useState(initialHasImage);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > IMAGE_UPLOAD_LIMIT_BYTES) return toast.error(`Images must be ${IMAGE_UPLOAD_LIMIT_LABEL} or smaller.`);
    const body = new FormData();
    body.append("file", file);
    setBusy(true);
    try {
      const response = await fetch("/api/account/image", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not upload this image.");
      setHasImage(true);
      setVersion(Date.now());
      toast.success("Profile image updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload this image.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const response = await fetch("/api/account/image", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not remove this image.");
      setHasImage(false);
      toast.success("Profile image removed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove this image.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
    <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
      {hasImage ? <Image src={`/api/account/image?v=${version}`} alt="Your profile" width={80} height={80} unoptimized className="size-full object-cover" /> : <UserRound size={30} />}
    </div>
    <div className="min-w-0 flex-1">
      <h2 className="text-sm font-semibold">Profile photo</h2>
      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">JPEG, PNG, or WebP · up to {IMAGE_UPLOAD_LIMIT_LABEL}. You can replace this single profile photo at any time. The image is stored privately and served only to your signed-in session.</p>
      {storageEnabled ? <div className="mt-3 flex flex-wrap items-center gap-2"><Input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a profile image" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} className="max-w-xs text-xs" />{hasImage ? <Button type="button" size="sm" variant="ghost" onClick={remove} disabled={busy}><Trash2 size={14} /> Remove</Button> : null}</div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-300"><ImagePlus size={13} className="mr-1 inline" />Optional image storage is not configured.</p>}
    </div>
  </section>;
}
