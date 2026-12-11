import "server-only";
import { NextResponse } from "next/server";
import { MAX_IMAGE_UPLOAD_BYTES, ImageValidationError, imageLimitLabel, normalizeUploadedImage } from "@/lib/storage/images";
import { FeatureUnavailableError, QuotaExceededError } from "@/lib/subscriptions/plans";
import { toApiError } from "@/lib/http";

const MAX_MULTIPART_OVERHEAD_BYTES = 128 * 1024;

export class ImageUploadTooLargeError extends Error {
  constructor(readonly limitBytes: number) {
    super("Image upload too large.");
  }
}

async function readBoundedBody(request: Request, maxRequestBytes: number, limitBytes: number) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxRequestBytes) {
    throw new ImageUploadTooLargeError(limitBytes);
  }
  if (!request.body) throw new ImageValidationError("Choose a JPEG, PNG, or WebP image.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxRequestBytes) {
        await reader.cancel();
        throw new ImageUploadTooLargeError(limitBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readImageUpload(request: Request, maxUploadBytes = MAX_IMAGE_UPLOAD_BYTES) {
  const maxRequestBytes = maxUploadBytes + MAX_MULTIPART_OVERHEAD_BYTES;
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new ImageValidationError("Choose a JPEG, PNG, or WebP image.");
  }
  const body = await readBoundedBody(request, maxRequestBytes, maxUploadBytes);
  const boundedRequest = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: body.buffer as ArrayBuffer,
  });
  let form: FormData;
  try {
    form = await boundedRequest.formData();
  } catch {
    throw new ImageValidationError("The image upload request is invalid.");
  }
  const entry = form.get("file");
  if (!entry || typeof entry === "string") throw new ImageValidationError("Choose a JPEG, PNG, or WebP image.");
  if (entry.size > maxUploadBytes) throw new ImageUploadTooLargeError(maxUploadBytes);
  return normalizeUploadedImage(new Uint8Array(await entry.arrayBuffer()), maxUploadBytes);
}

export function imageResponse(bytes: Uint8Array) {
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}

export function imageRouteError(error: unknown) {
  if (error instanceof FeatureUnavailableError || error instanceof QuotaExceededError) return toApiError(error);
  if (error instanceof ImageUploadTooLargeError) {
    return NextResponse.json({ error: `Images must be ${imageLimitLabel(error.limitBytes)} or smaller.` }, { status: 413 });
  }
  if (error instanceof ImageValidationError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  return NextResponse.json({ error: "Image storage is unavailable. Please try again later." }, { status: 503 });
}
