import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans, platformSettings, users } from "@/db/schema";
import {
  FeatureUnavailableError,
  PLAN_CATALOG,
  PLAN_LIST,
  type PlanDefinition,
  type PlanFeature,
  type PlanFeaturePermissions,
  type PlanLimits,
  type SubscriptionPlanId,
} from "@/lib/subscriptions/plans";

export type { PlanDefinition } from "@/lib/subscriptions/plans";

export type PlanRecord = typeof plans.$inferSelect;
export type PlanSelectExecutor = Pick<typeof db, "select">;

export type PlatformSettings = {
  platformName: string;
  platformTagline: string;
  supportEmail: string;
  registrationOpen: boolean;
  defaultPlan: SubscriptionPlanId;
  globalMaxImageUploadBytes: number;
  maintenanceMode: boolean;
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: "Contact Book",
  platformTagline: "Your people, clearly organized.",
  supportEmail: "",
  registrationOpen: true,
  defaultPlan: "free",
  globalMaxImageUploadBytes: 2 * 1024 * 1024,
  maintenanceMode: false,
};

function isPlanId(value: unknown): value is SubscriptionPlanId {
  return value === "free" || value === "plus" || value === "pro";
}

function mergeLimits(id: SubscriptionPlanId, limits: PlanLimits): PlanLimits {
  return { ...PLAN_CATALOG[id].limits, ...limits };
}

function mergeFeatures(id: SubscriptionPlanId, features: PlanFeaturePermissions): PlanFeaturePermissions {
  return { ...PLAN_CATALOG[id].features, ...features };
}

export function planRecordToDefinition(row: PlanRecord, defaultPlanId: SubscriptionPlanId = "free"): PlanDefinition {
  const fallback = PLAN_CATALOG[row.id] ?? PLAN_CATALOG.free;
  const comingSoon = row.comingSoon;
  const availability = comingSoon || !row.isActive ? "coming-soon" as const : "available" as const;
  const limits = mergeLimits(row.id, row.limits);
  const features = mergeFeatures(row.id, row.features);
  const storageLimitLabel = row.storageLimitBytes
    ? row.storageLimitBytes >= 1024 ** 3
      ? `${Math.round(row.storageLimitBytes / 1024 ** 3)} GB`
      : `${Math.round(row.storageLimitBytes / 1024 ** 2)} MB`
    : `${Math.round(limits.imageUploadBytes / 1024 ** 2)} MB per image`;
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    displayLabel: row.displayLabel || row.name,
    badgeLabel: row.badgeLabel,
    displayOrder: row.displayOrder,
    isActive: row.isActive,
    isPublic: row.isPublic,
    assignable: row.assignable,
    comingSoon,
    registrationOpen: row.registrationOpen && row.isActive && row.id === defaultPlanId,
    purchaseAvailable: false,
    availability,
    billingInterval: row.billingInterval === "month" ? "month" : null,
    priceDisplay: row.priceDisplay,
    priceLabel: row.priceLabel,
    priceNote: row.priceNote,
    limits,
    plannedLimits: comingSoon ? limits : null,
    plannedLimitsIndicative: comingSoon,
    storageLimitBytes: row.storageLimitBytes,
    storageLimitLabel,
    storageLimitIndicative: comingSoon && row.storageLimitBytes !== null,
    features,
    featurePermissions: features,
    highlights: fallback.highlights,
    includedFeatures: fallback.includedFeatures,
  };
}

export function planRowToDefinition(row: PlanRecord, defaultPlanId: SubscriptionPlanId = "free") {
  return planRecordToDefinition(row, defaultPlanId);
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const rows = await db.select().from(platformSettings);
    const values = new Map(rows.map((row) => [row.key, row.value]));
    const defaultPlan = values.get("default_plan");
    const maxImage = values.get("global_max_image_upload_bytes");
    const registrationOpen = values.get("registration_open");
    const maintenanceMode = values.get("maintenance_mode");
    return {
      platformName: typeof values.get("platform_name") === "string" ? values.get("platform_name") as string : DEFAULT_PLATFORM_SETTINGS.platformName,
      platformTagline: typeof values.get("platform_tagline") === "string" ? values.get("platform_tagline") as string : DEFAULT_PLATFORM_SETTINGS.platformTagline,
      supportEmail: typeof values.get("support_email") === "string" ? values.get("support_email") as string : DEFAULT_PLATFORM_SETTINGS.supportEmail,
      registrationOpen: typeof registrationOpen === "boolean" ? registrationOpen : DEFAULT_PLATFORM_SETTINGS.registrationOpen,
      defaultPlan: isPlanId(defaultPlan) ? defaultPlan : DEFAULT_PLATFORM_SETTINGS.defaultPlan,
      globalMaxImageUploadBytes: typeof maxImage === "number" && Number.isFinite(maxImage) ? maxImage : DEFAULT_PLATFORM_SETTINGS.globalMaxImageUploadBytes,
      maintenanceMode: typeof maintenanceMode === "boolean" ? maintenanceMode : DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
    };
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export async function getPlanRecords() {
  return db.select().from(plans).orderBy(asc(plans.displayOrder), asc(plans.id));
}

export async function getPlanDefinitions(defaultPlanId?: SubscriptionPlanId) {
  try {
    const settings = await getPlatformSettings();
    const rows = await getPlanRecords();
    if (!rows.length) return PLAN_LIST;
    return rows.map((row) => planRecordToDefinition(row, defaultPlanId ?? settings.defaultPlan));
  } catch {
    return PLAN_LIST;
  }
}

export async function getPublicPlanDefinitions() {
  const definitions = await getPlanDefinitions();
  return definitions.filter((plan) => plan.isPublic && plan.isActive).sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getPlanDefinition(id: SubscriptionPlanId): Promise<PlanDefinition> {
  const settings = await getPlatformSettings();
  try {
    const [row] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
    return row ? planRecordToDefinition(row, settings.defaultPlan) : PLAN_CATALOG[id] ?? PLAN_CATALOG.free;
  } catch {
    return PLAN_CATALOG[id] ?? PLAN_CATALOG.free;
  }
}

export async function getMemberPlanDefinition(memberId: string): Promise<PlanDefinition> {
  const [member] = await db.select({ plan: users.subscriptionPlan }).from(users).where(eq(users.id, memberId)).limit(1);
  return getPlanDefinition(member?.plan ?? "free");
}

export async function getPlanDefinitionForExecutor(executor: PlanSelectExecutor, id: SubscriptionPlanId, defaultPlanId: SubscriptionPlanId = "free") {
  const [row] = await executor.select().from(plans).where(eq(plans.id, id)).limit(1);
  return row ? planRecordToDefinition(row, defaultPlanId) : PLAN_CATALOG[id] ?? PLAN_CATALOG.free;
}

export async function getAssignablePlanDefinitions() {
  const definitions = await getPlanDefinitions();
  return definitions.filter((plan) => plan.isActive && plan.assignable);
}

export async function getDefaultPlanId(): Promise<SubscriptionPlanId> {
  return "free";
}

export async function isRegistrationOpen() {
  const settings = await getPlatformSettings();
  if (!settings.registrationOpen || settings.maintenanceMode) return false;
  const plan = await getPlanDefinition("free");
  return plan.isActive && plan.assignable && plan.registrationOpen;
}

export function assertPlanFeature(plan: PlanDefinition, feature: PlanFeature) {
  if (plan.features[feature]) return;
  throw new FeatureUnavailableError({
    feature,
    plan: plan.id,
    planName: plan.name,
  });
}

export async function assertMemberFeature(planId: SubscriptionPlanId, feature: PlanFeature) {
  const plan = await getPlanDefinition(planId);
  assertPlanFeature(plan, feature);
  return plan;
}

export function effectiveImageUploadBytes(plan: PlanDefinition, settings: PlatformSettings) {
  return Math.max(0, Math.min(plan.limits.imageUploadBytes, settings.globalMaxImageUploadBytes));
}

export function formatPlanStorage(bytes: number | null) {
  if (!bytes) return "—";
  if (bytes >= 1024 ** 3) return `${Math.round(bytes / 1024 ** 3)} GB`;
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}
