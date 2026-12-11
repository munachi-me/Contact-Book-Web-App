import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  requireAdminApi: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { transaction: mocks.transaction } }));
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: mocks.requireAdminApi }));

import { PATCH } from "@/app/api/admin/plans/[planId]/route";

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Plus",
    tagline: "For a growing circle",
    description: "More room.",
    displayLabel: "Plus",
    badgeLabel: "Coming soon",
    displayOrder: 1,
    isActive: true,
    isPublic: true,
    assignable: true,
    comingSoon: true,
    registrationOpen: false,
    priceDisplay: "Coming soon",
    priceLabel: null,
    priceNote: "Pricing not announced.",
    billingInterval: "month",
    storageLimitBytes: 5 * 1024 ** 3,
    maxImageUploadBytes: 2 * 1024 ** 2,
    maxProfilePictures: 1,
    limits: {
      contacts: 1200,
      groups: 30,
      companies: 120,
      activeSharingRelationships: 120,
      pendingInvitations: 60,
      csvImportsPerMonth: 25,
      vcardImportsPerMonth: 25,
      imageUploadBytes: 2 * 1024 ** 2,
      profilePictures: 1,
    },
    features: {
      contactPhotos: true,
      memberProfilePhoto: true,
      sharing: true,
      csvImport: true,
      vcardImport: true,
      exports: true,
      birthdayReminders: true,
      searchFiltering: true,
      contactNotes: true,
      groupManagement: true,
      companyManagement: true,
      advancedOrganization: true,
      prioritySupport: false,
    },
    ...overrides,
  };
}

function useTransaction(existing: unknown[] = [{ id: "plus" }]) {
  const state: { updateValues?: Record<string, unknown>; auditValues?: Record<string, unknown> } = {};
  const selectBuilder = {
    from: vi.fn(() => selectBuilder),
    where: vi.fn(() => selectBuilder),
    for: vi.fn(() => selectBuilder),
    limit: vi.fn(async () => existing),
  };
  const updateBuilder = {
    set: vi.fn((values: Record<string, unknown>) => {
      state.updateValues = values;
      return updateBuilder;
    }),
    where: vi.fn(() => updateBuilder),
    returning: vi.fn(async () => [{ ...(existing[0] as Record<string, unknown> | undefined ?? {}), ...state.updateValues }]),
  };
  const tx = {
    select: vi.fn(() => selectBuilder),
    update: vi.fn(() => updateBuilder),
    insert: vi.fn(() => ({ values: vi.fn(async (values: Record<string, unknown>) => { state.auditValues = values; }) })),
  };
  mocks.transaction.mockImplementation(async (callback: (executor: typeof tx) => unknown) => callback(tx));
  return state;
}

function request(body: unknown) {
  return new NextRequest("https://app.example.test/api/admin/plans/plus", {
    method: "PATCH",
    headers: { origin: "https://app.example.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function context(planId = "plus") {
  return { params: Promise.resolve({ planId }) };
}

describe("administrator plan configuration", () => {
  beforeEach(() => {
    mocks.transaction.mockReset();
    mocks.requireAdminApi.mockReset().mockResolvedValue({ admin: { username: "book-admin" } });
  });

  it("rejects unauthenticated administrators", async () => {
    const response = NextResponse.json({ error: "Forbidden" }, { status: 403 });
    mocks.requireAdminApi.mockResolvedValue({ admin: null, response });
    const result = await PATCH(request(validBody()), context());
    expect(result.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects an unknown plan id", async () => {
    const result = await PATCH(request(validBody()), context("enterprise"));
    expect(result.status).toBe(404);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("updates configured limits and never enables purchase", async () => {
    const state = useTransaction();
    const result = await PATCH(request(validBody({ purchaseAvailable: true })), context());
    expect(result.status).toBe(200);
    expect(state.updateValues).toMatchObject({
      name: "Plus",
      purchaseAvailable: false,
      limits: expect.objectContaining({ contacts: 1200 }),
      features: expect.objectContaining({ advancedOrganization: true }),
    });
    expect(state.auditValues).toMatchObject({
      adminUsername: "book-admin",
      action: "plan.updated",
      resourceType: "plan",
      resourceId: "plus",
    });
  });

  it("rejects invalid quotas", async () => {
    const body = validBody({ limits: { ...validBody().limits, contacts: -1 } });
    const result = await PATCH(request(body), context());
    expect(result.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("returns not found when the plan row is missing", async () => {
    useTransaction([]);
    const result = await PATCH(request(validBody()), context());
    expect(result.status).toBe(404);
  });
});
