import "server-only";
import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import sharp from "sharp";
import { getS3StorageConfig } from "@/lib/server-config";
import { IMAGE_UPLOAD_LIMIT_BYTES } from "@/lib/subscriptions/plans";

export const MAX_IMAGE_UPLOAD_BYTES = IMAGE_UPLOAD_LIMIT_BYTES;
const MAX_IMAGE_PIXELS = 25_000_000;
// Preserve access to objects created under the previous 3 MB stored-object cap.
const MAX_LEGACY_STORED_IMAGE_BYTES = 3 * 1024 * 1024;

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageValidationError";
  }
}

let cachedClient: S3Client | null | undefined;
let cachedConfigFingerprint = "";
let cachedBucket = "";

function storageClient() {
  const config = getS3StorageConfig();
  if (!config) return null;
  const fingerprint = [config.endpoint ?? "", config.accessKeyId, config.secretAccessKey, config.region, config.bucket].join("\u0000");
  if (cachedClient && fingerprint === cachedConfigFingerprint) return { client: cachedClient, bucket: cachedBucket };
  cachedClient?.destroy();
  cachedClient = new S3Client({
    ...(config.endpoint ? { endpoint: config.endpoint, forcePathStyle: true } : {}),
    region: config.region,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  cachedConfigFingerprint = fingerprint;
  cachedBucket = config.bucket;
  return { client: cachedClient, bucket: cachedBucket };
}

export function profileImagePrefix(userId: string) {
  return `profiles/${userId}/`;
}

export function contactImagePrefix(contactId: string) {
  return `contacts/${contactId}/`;
}

export function imageLimitLabel(bytes: number) {
  const mb = bytes / 1024 ** 2;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}

export async function normalizeUploadedImage(bytes: Uint8Array, maxUploadBytes = MAX_IMAGE_UPLOAD_BYTES) {
  if (bytes.byteLength === 0) throw new ImageValidationError("Choose a JPEG, PNG, or WebP image.");
  if (bytes.byteLength > maxUploadBytes) throw new ImageValidationError(`Images must be ${imageLimitLabel(maxUploadBytes)} or smaller.`);

  let format: string | undefined;
  try {
    const metadata = await sharp(bytes, { failOn: "error", limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
    format = metadata.format;
    if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
      throw new ImageValidationError("The image dimensions are not supported.");
    }
  } catch (error) {
    if (error instanceof ImageValidationError) throw error;
    throw new ImageValidationError("The uploaded file is not a valid image.");
  }
  if (format !== "jpeg" && format !== "png" && format !== "webp") {
    throw new ImageValidationError("Only JPEG, PNG, and WebP images are allowed.");
  }

  try {
    const output = await sharp(bytes, { failOn: "error", limitInputPixels: MAX_IMAGE_PIXELS })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer();
    if (output.byteLength > maxUploadBytes) {
      throw new ImageValidationError("The processed image is too large to store.");
    }
    return { bytes: output, contentType: "image/webp" as const };
  } catch (error) {
    if (error instanceof ImageValidationError) throw error;
    throw new ImageValidationError("The uploaded image could not be decoded safely.");
  }
}

export function makeProfileImageKey(userId: string) {
  return `${profileImagePrefix(userId)}${randomUUID()}.webp`;
}

export function makeContactImageKey(contactId: string) {
  return `${contactImagePrefix(contactId)}${randomUUID()}.webp`;
}

export async function putImageObject(key: string, bytes: Uint8Array) {
  const storage = storageClient();
  if (!storage) return false;
  await storage.client.send(new PutObjectCommand({
    Bucket: storage.bucket,
    Key: key,
    Body: bytes,
    ContentType: "image/webp",
    CacheControl: "private, no-store",
  }));
  return true;
}

export async function getImageObject(key: string, expectedPrefix: string) {
  if (!key.startsWith(expectedPrefix) || !key.endsWith(".webp")) return null;
  const storage = storageClient();
  if (!storage) return null;
  const result = await storage.client.send(new GetObjectCommand({ Bucket: storage.bucket, Key: key }));
  if (!result.Body || (typeof result.ContentLength === "number" && result.ContentLength > MAX_LEGACY_STORED_IMAGE_BYTES)) return null;
  const bytes = await result.Body.transformToByteArray();
  if (bytes.byteLength > MAX_LEGACY_STORED_IMAGE_BYTES) return null;
  return { bytes, contentType: "image/webp" as const };
}

/**
 * Delete only keys stored for the corresponding Contact Book profile/contact.
 * This is deliberately best-effort after the database row has been changed or
 * deleted; storage failures never roll back a successful record operation.
 */
export async function deleteImageObject(key: string | null | undefined, expectedPrefix: string) {
  if (!key || !key.startsWith(expectedPrefix) || !key.endsWith(".webp")) return false;
  try {
    const storage = storageClient();
    if (!storage) return false;
    await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function deleteImageObjects(objects: readonly { key: string | null | undefined; expectedPrefix: string }[]) {
  const batchSize = 8;
  for (let index = 0; index < objects.length; index += batchSize) {
    await Promise.all(objects.slice(index, index + batchSize).map(({ key, expectedPrefix }) => deleteImageObject(key, expectedPrefix)));
  }
}
