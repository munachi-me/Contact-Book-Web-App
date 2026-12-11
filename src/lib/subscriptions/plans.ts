import {
  FEATURE_LABELS,
  PLAN_FEATURES,
  QUOTA_LABELS,
  QUOTA_RESOURCES,
  SUBSCRIPTION_PLAN_IDS,
  type PlanFeature,
  type PlanFeaturePermissions,
  type PlanLimits,
  type QuotaResource,
  type SubscriptionPlanId,
} from "@/lib/subscriptions/plan-types";

export {
  FEATURE_LABELS,
  PLAN_FEATURES,
  QUOTA_LABELS,
  QUOTA_RESOURCES,
  SUBSCRIPTION_PLAN_IDS,
  type PlanFeature,
  type PlanFeaturePermissions,
  type PlanLimits,
  type QuotaResource,
  type SubscriptionPlanId,
};

export const FREE_PLAN_ID = "free" as const;
export const IMAGE_UPLOAD_LIMIT_MB = 2;
export const IMAGE_UPLOAD_LIMIT_LABEL = `${IMAGE_UPLOAD_LIMIT_MB} MB`;
export const IMAGE_UPLOAD_LIMIT_BYTES = IMAGE_UPLOAD_LIMIT_MB * 1024 * 1024;

export const FREE_PLAN_LIMITS: PlanLimits = {
  contacts: 100,
  groups: 5,
  companies: 10,
  activeSharingRelationships: 20,
  pendingInvitations: 10,
  csvImportsPerMonth: 3,
  vcardImportsPerMonth: 3,
  imageUploadBytes: IMAGE_UPLOAD_LIMIT_BYTES,
  profilePictures: 1,
};

export const PLANNED_PAID_LIMITS = {
  plus: {
    contacts: 1_000,
    groups: 25,
    companies: 100,
    activeSharingRelationships: 100,
    pendingInvitations: 50,
    csvImportsPerMonth: 20,
    vcardImportsPerMonth: 20,
    imageUploadBytes: IMAGE_UPLOAD_LIMIT_BYTES,
    profilePictures: 1,
  },
  pro: {
    contacts: 10_000,
    groups: 100,
    companies: 500,
    activeSharingRelationships: 500,
    pendingInvitations: 250,
    csvImportsPerMonth: 100,
    vcardImportsPerMonth: 100,
    imageUploadBytes: IMAGE_UPLOAD_LIMIT_BYTES,
    profilePictures: 1,
  },
} as const satisfies Record<"plus" | "pro", PlanLimits>;

const FREE_FEATURES: PlanFeaturePermissions = {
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
  advancedOrganization: false,
  prioritySupport: false,
};

const PLUS_FEATURES: PlanFeaturePermissions = {
  ...FREE_FEATURES,
  advancedOrganization: true,
};

const PRO_FEATURES: PlanFeaturePermissions = {
  ...PLUS_FEATURES,
  prioritySupport: true,
};

export type PlanDefinition = {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  description: string;
  displayLabel: string;
  badgeLabel: string | null;
  displayOrder: number;
  isActive: boolean;
  isPublic: boolean;
  assignable: boolean;
  comingSoon: boolean;
  registrationOpen: boolean;
  purchaseAvailable: boolean;
  availability: "available" | "coming-soon";
  billingInterval: "month" | null;
  priceDisplay: string;
  priceLabel: string | null;
  priceNote: string;
  limits: PlanLimits;
  plannedLimits: PlanLimits | null;
  plannedLimitsIndicative: boolean;
  storageLimitBytes: number | null;
  storageLimitLabel: string;
  storageLimitIndicative: boolean;
  features: PlanFeaturePermissions;
  featurePermissions: PlanFeaturePermissions;
  highlights: readonly string[];
  includedFeatures: readonly string[];
};

function formatBytes(bytes: number | null) {
  if (bytes === null) return "Per-image limits apply";
  if (bytes >= 1024 ** 3) return `${Math.round(bytes / 1024 ** 3)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function buildHighlights(limits: PlanLimits, comingSoon: boolean) {
  const prefix = comingSoon ? "Planned: " : "";
  return [
    `${prefix}${limits.contacts.toLocaleString("en-US")} contacts, ${limits.groups.toLocaleString("en-US")} groups, and ${limits.companies.toLocaleString("en-US")} companies`,
    `${prefix}${limits.activeSharingRelationships.toLocaleString("en-US")} active sharing relationships and ${limits.pendingInvitations.toLocaleString("en-US")} pending invitations`,
    `${prefix}${limits.csvImportsPerMonth.toLocaleString("en-US")} CSV imports and ${limits.vcardImportsPerMonth.toLocaleString("en-US")} vCard imports per month`,
    `${prefix}${formatBytes(limits.imageUploadBytes)} per image and ${limits.profilePictures} profile photo${limits.profilePictures === 1 ? "" : "s"}`,
  ];
}

function buildIncludedFeatures(features: PlanFeaturePermissions) {
  return PLAN_FEATURES.filter((feature) => features[feature]).map((feature) => FEATURE_LABELS[feature]);
}

function definition(input: {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  description: string;
  displayLabel: string;
  badgeLabel?: string | null;
  displayOrder: number;
  comingSoon: boolean;
  registrationOpen: boolean;
  priceDisplay: string;
  priceLabel: string | null;
  priceNote: string;
  billingInterval: "month" | null;
  limits: PlanLimits;
  features: PlanFeaturePermissions;
  storageLimitBytes: number | null;
}): PlanDefinition {
  const availability = input.comingSoon ? "coming-soon" : "available";
  return {
    ...input,
    badgeLabel: input.badgeLabel ?? null,
    isActive: true,
    isPublic: true,
    assignable: true,
    purchaseAvailable: false,
    availability,
    plannedLimits: input.comingSoon ? input.limits : null,
    plannedLimitsIndicative: input.comingSoon,
    storageLimitLabel: input.storageLimitBytes ? formatBytes(input.storageLimitBytes) : `${formatBytes(input.limits.imageUploadBytes)} per image`,
    storageLimitIndicative: input.comingSoon && input.storageLimitBytes !== null,
    featurePermissions: input.features,
    highlights: buildHighlights(input.limits, input.comingSoon),
    includedFeatures: buildIncludedFeatures(input.features),
  };
}

export const PLAN_CATALOG: Record<SubscriptionPlanId, PlanDefinition> = {
  free: definition({
    id: "free",
    name: "Free",
    tagline: "For your personal network",
    description: "A thoughtful home for your personal network.",
    displayLabel: "Free forever",
    badgeLabel: "Available",
    displayOrder: 0,
    comingSoon: false,
    registrationOpen: true,
    priceDisplay: "$0",
    priceLabel: "Free forever",
    priceNote: "No card, no trial, no expiry.",
    billingInterval: null,
    limits: FREE_PLAN_LIMITS,
    features: FREE_FEATURES,
    storageLimitBytes: null,
  }),
  plus: definition({
    id: "plus",
    name: "Plus",
    tagline: "For a growing circle",
    description: "More room for a growing circle and richer workflows.",
    displayLabel: "Plus",
    badgeLabel: "Coming soon",
    displayOrder: 1,
    comingSoon: true,
    registrationOpen: false,
    priceDisplay: "Coming soon",
    priceLabel: null,
    priceNote: "Pricing not announced.",
    billingInterval: "month",
    limits: PLANNED_PAID_LIMITS.plus,
    features: PLUS_FEATURES,
    storageLimitBytes: 5 * 1024 ** 3,
  }),
  pro: definition({
    id: "pro",
    name: "Pro",
    tagline: "For power users",
    description: "Planned tools for people who manage a larger network.",
    displayLabel: "Pro",
    badgeLabel: "Coming soon",
    displayOrder: 2,
    comingSoon: true,
    registrationOpen: false,
    priceDisplay: "Coming soon",
    priceLabel: null,
    priceNote: "Pricing not announced.",
    billingInterval: "month",
    limits: PLANNED_PAID_LIMITS.pro,
    features: PRO_FEATURES,
    storageLimitBytes: 25 * 1024 ** 3,
  }),
};

export const PLAN_LIST = [...SUBSCRIPTION_PLAN_IDS]
  .map((id) => PLAN_CATALOG[id])
  .sort((a, b) => a.displayOrder - b.displayOrder);

export function getPlanName(plan: SubscriptionPlanId) {
  return PLAN_CATALOG[plan]?.name ?? plan;
}

export function getEnforcedQuotaLimit(resource: QuotaResource) {
  return FREE_PLAN_LIMITS[resource];
}

export function getPlanLimit(plan: SubscriptionPlanId, resource: QuotaResource) {
  return (PLAN_CATALOG[plan]?.limits ?? FREE_PLAN_LIMITS)[resource];
}

export function isPlanPurchasable(plan: SubscriptionPlanId) {
  return PLAN_CATALOG[plan]?.purchaseAvailable === true && PLAN_CATALOG[plan]?.availability === "available";
}

export function getUtcMonthWindow(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start, end };
}

export function assertQuotaCapacity(input: {
  resource: QuotaResource;
  current: number;
  requested?: number;
  plan?: SubscriptionPlanId;
  planName?: string;
  limits?: PlanLimits;
  resetAt?: Date;
}) {
  const requested = input.requested ?? 1;
  const plan = input.plan ?? FREE_PLAN_ID;
  const limit = input.limits ? input.limits[input.resource] : getPlanLimit(plan, input.resource);
  if (input.current + requested <= limit) return;

  const currentPlanName = input.planName ?? getPlanName(plan);
  const message = `The ${currentPlanName} plan allows ${limit} ${QUOTA_LABELS[input.resource]}. You currently use ${input.current}; this action would add ${requested}. Your existing data is unchanged.`;
  throw new QuotaExceededError({
    resource: input.resource,
    limit,
    current: input.current,
    requested,
    plan,
    planName: currentPlanName,
    message,
    resetAt: input.resetAt,
  });
}

export class QuotaExceededError extends Error {
  readonly code = "QUOTA_EXCEEDED";
  readonly resource: QuotaResource;
  readonly limit: number;
  readonly current: number;
  readonly requested: number;
  readonly plan: SubscriptionPlanId;
  readonly planName: string;
  readonly resetAt?: Date;

  constructor(input: {
    resource: QuotaResource;
    limit: number;
    current: number;
    requested: number;
    plan: SubscriptionPlanId;
    planName?: string;
    message: string;
    resetAt?: Date;
  }) {
    super(input.message);
    this.name = "QuotaExceededError";
    this.resource = input.resource;
    this.limit = input.limit;
    this.current = input.current;
    this.requested = input.requested;
    this.plan = input.plan;
    this.planName = input.planName ?? getPlanName(input.plan);
    this.resetAt = input.resetAt;
  }
}

export class FeatureUnavailableError extends Error {
  readonly code = "FEATURE_UNAVAILABLE";
  readonly feature: PlanFeature;
  readonly plan: SubscriptionPlanId;
  readonly planName: string;

  constructor(input: { feature: PlanFeature; plan: SubscriptionPlanId; planName?: string; message?: string }) {
    super(input.message ?? `${FEATURE_LABELS[input.feature]} is not available on the ${input.planName ?? getPlanName(input.plan)} plan. Your existing data is unchanged.`);
    this.name = "FeatureUnavailableError";
    this.feature = input.feature;
    this.plan = input.plan;
    this.planName = input.planName ?? getPlanName(input.plan);
  }
}
