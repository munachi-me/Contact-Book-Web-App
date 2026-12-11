import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, plans } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { apiError, toApiError } from "@/lib/http";
import { PLAN_FEATURES, QUOTA_RESOURCES } from "@/lib/subscriptions/plan-types";
import { PLAN_CATALOG, type SubscriptionPlanId } from "@/lib/subscriptions/plans";

type RouteContext = { params: Promise<{ planId: string }> };

const limitShape = Object.fromEntries(
  QUOTA_RESOURCES.map((resource) => [resource, z.number().int().min(0).max(1_000_000_000)]),
) as Record<(typeof QUOTA_RESOURCES)[number], z.ZodNumber>;

const featureShape = Object.fromEntries(
  PLAN_FEATURES.map((feature) => [feature, z.boolean()]),
) as Record<(typeof PLAN_FEATURES)[number], z.ZodBoolean>;

const updateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  tagline: z.string().trim().max(160),
  description: z.string().trim().max(1000),
  displayLabel: z.string().trim().max(80),
  badgeLabel: z.string().trim().max(40).nullable(),
  displayOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
  isPublic: z.boolean(),
  assignable: z.boolean(),
  comingSoon: z.boolean(),
  registrationOpen: z.boolean(),
  priceDisplay: z.string().trim().max(80),
  priceLabel: z.string().trim().max(80).nullable(),
  priceNote: z.string().trim().max(240),
  billingInterval: z.enum(["month"]).nullable(),
  storageLimitBytes: z.number().int().min(0).max(1_099_511_627_776).nullable(),
  maxImageUploadBytes: z.number().int().min(0).max(20 * 1024 * 1024),
  maxProfilePictures: z.number().int().min(0).max(100),
  limits: z.object({
    ...limitShape,
    imageUploadBytes: z.number().int().min(0).max(20 * 1024 * 1024),
    profilePictures: z.number().int().min(0).max(100),
  }),
  features: z.object(featureShape),
});

function isPlanId(value: string): value is SubscriptionPlanId {
  return value === "free" || value === "plus" || value === "pro";
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const { planId } = await params;
    if (!isPlanId(planId)) return apiError("Plan not found.", 404);
    const data = updateSchema.parse(await request.json());
    const limits = { ...data.limits, imageUploadBytes: data.maxImageUploadBytes, profilePictures: data.maxProfilePictures };
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(plans).where(eq(plans.id, planId)).for("update").limit(1);
      if (!existing) return null;
      const [updated] = await tx.update(plans).set({
        name: data.name,
        tagline: data.tagline,
        description: data.description,
        displayLabel: data.displayLabel,
        badgeLabel: data.badgeLabel || null,
        displayOrder: data.displayOrder,
        isActive: data.isActive,
        isPublic: data.isPublic,
        assignable: data.assignable,
        comingSoon: data.comingSoon,
        registrationOpen: data.registrationOpen,
        purchaseAvailable: false,
        priceDisplay: data.priceDisplay,
        priceLabel: data.priceLabel || null,
        priceNote: data.priceNote,
        billingInterval: data.billingInterval,
        limits,
        features: data.features,
        storageLimitBytes: data.storageLimitBytes,
        maxImageUploadBytes: data.maxImageUploadBytes,
        maxProfilePictures: data.maxProfilePictures,
        updatedAt: new Date(),
      }).where(eq(plans.id, planId)).returning();
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "plan.updated",
        resourceType: "plan",
        resourceId: planId,
        metadata: {
          planName: updated?.name ?? PLAN_CATALOG[planId].name,
          limits,
          features: data.features,
          comingSoon: data.comingSoon,
          isActive: data.isActive,
          isPublic: data.isPublic,
          assignable: data.assignable,
          registrationOpen: data.registrationOpen,
        },
      });
      return updated;
    });
    if (!result) return apiError("Plan not found.", 404);
    return NextResponse.json({ plan: result });
  } catch (error) {
    return toApiError(error);
  }
}
