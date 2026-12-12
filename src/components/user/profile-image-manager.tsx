"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IMAGE_UPLOAD_LIMIT_BYTES } from "@/lib/subscriptions/plans";

function formatLimit(bytes: number) {
  const mb = bytes / 1024 ** 2;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}
import { Input } from "@/components/ui/input";

export function ProfileImageManager({ hasImage: initialHasImage, storageEnabled, imageUploadLimitBytes = IMAGE_UPLOAD_LIMIT_BYTES, uploadsAllowed = true }: { hasImage: boolean; storageEnabled: boolean; imageUploadLimitBytes?: number; uploadsAllowed?: boolean }) {
  const router = useRouter();
  const [hasImage, setHasImage] = useState(initialHasImage);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > imageUploadLimitBytes) return toast.error(`Images must be ${formatLimit(imageUploadLimitBytes)} or smaller.`);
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

  return (
    <Card className="flex flex-wrap items-center gap-4 p-4">
      <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-ink-muted">
        {hasImage ? <Image src={`/api/account/image?v=${version}`} alt="Your profile" width={64} height={64} unoptimized className="size-full object-cover" /> : <UserRound size={26} />}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[12.5px] font-semibold text-ink">Profile photo</h2>
        <p className="mt-0.5 text-[10.5px] leading-4 text-ink-muted">JPEG, PNG, or WebP up to {formatLimit(imageUploadLimitBytes)}. One replaceable photo, stored privately and served only to your signed-in session.</p>
        {!uploadsAllowed ? <p className="mt-2 text-[10.5px] text-warning"><ImagePlus size={12} className="mr-1 inline" />Profile photos are not available on your current plan.</p> : storageEnabled ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a profile image" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} className="max-w-xs py-1.5 text-[11px]" />
            {hasImage ? <Button type="button" size="sm" variant="ghost" onClick={remove} disabled={busy}><Trash2 size={13} /> Remove</Button> : null}
          </div>
        ) : <p className="mt-2 text-[10.5px] text-warning"><ImagePlus size={12} className="mr-1 inline" />Optional image storage is not configured.</p>}
      </div>
    </Card>
  );
}
