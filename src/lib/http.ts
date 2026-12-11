import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { FeatureUnavailableError, QuotaExceededError } from "@/lib/subscriptions/plans";

export class PayloadTooLargeError extends Error {}
export class InvalidJsonBodyError extends Error {}

export async function readJsonLimited<T>(request: Request, maxBytes: number): Promise<T> {
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidJsonBodyError("Request body is empty.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new PayloadTooLargeError("Request body exceeds the configured limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as T;
  } catch {
    throw new InvalidJsonBodyError("Request body must be valid UTF-8 JSON.");
  }
}

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status });
}

export function validationError(error: ZodError) {
  return apiError("Please check the highlighted fields and try again.", 422, error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })));
}

export function toApiError(error: unknown) {
  if (error instanceof QuotaExceededError) {
    return NextResponse.json({
      error: error.message,
      code: error.code,
      quota: {
        resource: error.resource,
        limit: error.limit,
        current: error.current,
        requested: error.requested,
        plan: error.plan,
        planName: error.planName,
        ...(error.resetAt ? { resetsAt: error.resetAt.toISOString() } : {}),
        upgradeHref: "/settings/plan",
      },
    }, { status: 403 });
  }
  if (error instanceof FeatureUnavailableError) {
    return NextResponse.json({
      error: error.message,
      code: error.code,
      feature: {
        key: error.feature,
        plan: error.plan,
        planName: error.planName,
        upgradeHref: "/settings/plan",
      },
    }, { status: 403 });
  }
  if (error instanceof ZodError) return validationError(error);
  if (error instanceof PayloadTooLargeError) return apiError("Request body is too large.", 413);
  if (error instanceof InvalidJsonBodyError) return apiError("Request body must be valid JSON.", 400);
  console.error("Request failed", error);
  return apiError("Something went wrong. Please try again.", 500);
}
