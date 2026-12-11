import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  requireAdminApi: vi.fn(),
  getPlatformSettings: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { transaction: mocks.transaction } }));
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: mocks.requireAdminApi }));
vi.mock("@/lib/subscriptions/plan-service", () => ({ getPlatformSettings: mocks.getPlatformSettings }));

import { PATCH } from "@/app/api/admin/settings/route";
import { adminAuditLogs, platformSettings } from "@/db/schema";

function request(body: unknown) {
  return new NextRequest("https://app.example.test/api/admin/settings", {
    method: "PATCH",
    headers: { origin: "https://app.example.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const valid = {
  platformName: "Contact Book",
  platformTagline: "Your people, clearly organized.",
  supportEmail: "support@example.test",
  registrationOpen: true,
  maintenanceMode: false,
  defaultPlan: "free",
  globalMaxImageUploadBytes: 2 * 1024 ** 2,
};

describe("administrator platform settings", () => {
  beforeEach(() => {
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
    mocks.getPlatformSettings.mockReset().mockResolvedValue({ ...valid });
  });

  it("rejects unauthenticated administrators", async () => {
    mocks.requireAdminApi.mockResolvedValue({ admin: null, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) });
    const result = await PATCH(request(valid));
    expect(result.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("validates the support email", async () => {
    const result = await PATCH(request({ ...valid, supportEmail: "not-an-email" }));
    expect(result.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("upserts every setting and writes an audit record", async () => {
    const inserted: Array<{ table: unknown; values: Record<string, unknown>; conflict?: Record<string, unknown> }> = [];
    const tx = {
      insert: vi.fn((table: unknown) => ({
        values: vi.fn((values: Record<string, unknown>) => {
          const entry: { table: unknown; values: Record<string, unknown>; conflict?: Record<string, unknown> } = { table, values };
          inserted.push(entry);
          return {
            onConflictDoUpdate: vi.fn(async (conflict: Record<string, unknown>) => { entry.conflict = conflict; }),
          };
        }),
      })),
    };
    mocks.transaction.mockImplementation(async (callback: (executor: typeof tx) => unknown) => callback(tx));

    const result = await PATCH(request(valid));
    expect(result.status).toBe(200);
    const settingsRows = inserted.filter((entry) => entry.table === platformSettings);
    expect(settingsRows.map((entry) => entry.values.key)).toEqual([
      "platform_name", "platform_tagline", "support_email", "registration_open", "maintenance_mode", "default_plan", "global_max_image_upload_bytes",
    ]);
    expect(settingsRows.every((entry) => entry.conflict)).toBe(true);
    expect(inserted.find((entry) => entry.table === adminAuditLogs)?.values).toMatchObject({
      adminUsername: "book-admin",
      action: "platform_settings.updated",
      resourceType: "platform_settings",
    });
  });
});
