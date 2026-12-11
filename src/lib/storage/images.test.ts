import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

import { ImageValidationError, MAX_IMAGE_UPLOAD_BYTES, imageLimitLabel, normalizeUploadedImage } from "@/lib/storage/images";

describe("uploaded images", () => {
  it("decodes and re-encodes a valid JPEG as a bounded WebP", async () => {
    const input = await sharp({
      create: { width: 64, height: 48, channels: 3, background: { r: 24, g: 108, b: 180 } },
    }).jpeg().toBuffer();

    const output = await normalizeUploadedImage(input);
    const metadata = await sharp(output.bytes).metadata();
    expect(output.contentType).toBe("image/webp");
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(64);
    expect(metadata.height).toBe(48);
  });

  it("rejects non-image data instead of trusting the submitted filename or MIME type", async () => {
    await expect(normalizeUploadedImage(Buffer.from("not an image")))
      .rejects.toBeInstanceOf(ImageValidationError);
  });

  it("rejects uploads larger than the raw-byte limit before decoding", async () => {
    const tooLarge = new Uint8Array(MAX_IMAGE_UPLOAD_BYTES + 1);
    await expect(normalizeUploadedImage(tooLarge))
      .rejects.toThrow("Images must be 2 MB or smaller.");
  });

  it("applies a plan-specific upload ceiling and formats its label", async () => {
    await expect(normalizeUploadedImage(new Uint8Array(1024 ** 2 + 1), 1024 ** 2))
      .rejects.toThrow("Images must be 1 MB or smaller.");
    expect(imageLimitLabel(1.5 * 1024 ** 2)).toBe("1.5 MB");
  });
});
