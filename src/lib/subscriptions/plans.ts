export const FREE_PLAN_ID = "free" as const;
export const SUBSCRIPTION_PLAN_IDS = ["free", "plus", "pro"] as const;

export type SubscriptionPlanId = (typeof SUBSCRIPTION_PLAN_IDS)[number];
export type QuotaResource =
  | "contacts"
  | "groups"
  | "companies"
  | "activeSharingRelationships"
  | "pendingInvitations"
  | "csvImportsPerMonth"
  | "vcardImportsPerMonth";

export const IMAGE_UPLOAD_LIMIT_MB = 2;
export const IMAGE_UPLOAD_LIMIT_LABEL = `${IMAGE_UPLOAD_LIMIT_MB} MB`;
export const IMAGE_UPLOAD_LIMIT_BYTES = IMAGE_UPLOAD_LIMIT_MB * 1024 * 1024;

export const FREE_PLAN_LIMITS = {
  contacts: 100,
  groups: 5,
  companies: 10,
  activeSharingRelationships: 20,
  pendingInvitations: 10,
  csvImportsPerMonth: 3,
  vcardImportsPerMonth: 3,
  imageUploadBytes: IMAGE_UPLOAD_LIMIT_BYTES,
  profilePictures: 1,
} as const;

/**
 * Planned quotas for paid tiers. These are presentation-only and are never
 * enforced or granted: getEnforcedQuotaLimit always returns the Free limit
 * until a verified billing provider can supply an entitlement.
 */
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
} as const;

export type PlanLimits = {
  contacts: number;
  groups: number;
  companies: number;
  activeSharingRelationships: number;
  pendingInvitations: number;
  csvImportsPerMonth: number;
  vcardImportsPerMonth: number;
  imageUploadBytes: number;
  profilePictures: number;
};

export type PlanFeature =
  | "contactPhotos"
  | "memberProfilePhoto"
  | "sharing"
  | "csvImport"
  | "vcardImport"
  | "exports"
  | "birthdayReminders"
  | "advancedOrganization"
  | "prioritySupport";

export type PlanFeaturePermissions = Record<PlanFeature, boolean>;

const FREE_FEATURES: PlanFeaturePermissions = {
  contactPhotos: true,
  memberProfilePhoto: true,
  sharing: true,
  csvImport: true,
  vcardImport: true,
  exports: true,
  birthdayReminders: true,
  advancedOrganization: false,
  prioritySupport: false,
};

export type PlanDefinition = {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  description: string;
  displayOrder: number;
  availability: "available" | "coming-soon";
  registrationOpen: boolean;
  purchaseAvailable: boolean;
  billingInterval: "month" | null;
  priceDisplay: string;
  priceLabel: string | null;
  priceNote: string;
  limits: PlanLimits | null;
  plannedLimits: PlanLimits | null;
  plannedLimitsIndicative: boolean;
  storageLimitBytes: number | null;
  storageLimitLabel: string;
  storageLimitIndicative: boolean;
  featurePermissions: PlanFeaturePermissions;
  highlights: readonly string[];
  includedFeatures: readonly string[];
};

export const PLAN_CATALOG: Record<SubscriptionPlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For your personal network",
    description: "A thoughtful home for your personal network.",
    displayOrder: 0,
    availability: "available",
    registrationOpen: true,
    purchaseAvailable: false,
    billingInterval: null,
    priceDisplay: "$0",
    priceLabel: "Free forever",
    priceNote: "No card, no trial, no expiry.",
    limits: FREE_PLAN_LIMITS,
    plannedLimits: null,
    plannedLimitsIndicative: false,
    storageLimitBytes: null,
    storageLimitLabel: "2 MB per image",
    storageLimitIndicative: false,
    featurePermissions: FREE_FEATURES,
    highlights: [
      "100 contacts, 5 groups, and 10 companies",
      "20 active sharing relationships and 10 pending invitations",
      "3 CSV imports and 3 vCard imports per month",
      "Images up to 2 MB, including one replaceable profile photo",
    ],
    includedFeatures: [
      "Contact pictures",
      "Private and shared notes",
      "Search and filtering",
      "CSV and vCard exports",
      "Birthday reminders",
    ],
  },
  plus: {
    id: "plus",
    name: "Plus",
    tagline: "For a growing circle",
    description: "More room for a growing circle and richer workflows.",
    displayOrder: 1,
    availability: "coming-soon",
    registrationOpen: false,
    purchaseAvailable: false,
    billingInterval: "month",
    priceDisplay: "Coming soon",
    priceLabel: null,
    priceNote: "Pricing not announced.",
    limits: null,
    plannedLimits: PLANNED_PAID_LIMITS.plus,
    plannedLimitsIndicative: true,
    storageLimitBytes: 5 * 1024 * 1024 * 1024,
    storageLimitLabel: "5 GB planned",
    storageLimitIndicative: true,
    featurePermissions: { ...FREE_FEATURES, advancedOrganization: true },
    highlights: [
      "Indicative: 1,000 contacts and 25 groups",
      "Indicative: 100 companies and 100 active shares",
      "Indicative: 20 CSV and 20 vCard imports per month",
      "Planned advanced organization and 5 GB storage",
    ],
    includedFeatures: [
      "Everything in Free",
      "Planned advanced organization",
      "Planned expanded import capacity",
      "Planned 5 GB image storage",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For power users",
    description: "Planned tools for people who manage a larger network.",
    displayOrder: 2,
    availability: "coming-soon",
    registrationOpen: false,
    purchaseAvailable: false,
    billingInterval: "month",
    priceDisplay: "Coming soon",
    priceLabel: null,
    priceNote: "Pricing not announced.",
    limits: null,
    plannedLimits: PLANNED_PAID_LIMITS.pro,
    plannedLimitsIndicative: true,
    storageLimitBytes: 25 * 1024 * 1024 * 1024,
    storageLimitLabel: "25 GB planned",
    storageLimitIndicative: true,
    featurePermissions: { ...FREE_FEATURES, advancedOrganization: true, prioritySupport: true },
    highlights: [
      "Indicative: 10,000 contacts and 100 groups",
      "Indicative: 500 companies and 500 active shares",
      "Indicative: 100 CSV and 100 vCard imports per month",
      "Planned priority support and 25 GB storage",
    ],
    includedFeatures: [
      "Everything in Plus",
      "Planned the highest directory limits",
      "Planned advanced collaboration controls",
      "Planned priority support",
    ],
  },
};

export const PLAN_LIST = [...SUBSCRIPTION_PLAN_IDS]
  .map((id) => PLAN_CATALOG[id])
  .sort((a, b) => a.displayOrder - b.displayOrder);

export const QUOTA_LABELS: Record<QuotaResource, string> = {
  contacts: "contacts",
  groups: "groups",
  companies: "companies",
  activeSharingRelationships: "active sharing relationships",
  pendingInvitations: "pending invitations",
  csvImportsPerMonth: "CSV imports this month",
  vcardImportsPerMonth: "vCard imports this month",
};

export function getPlanName(plan: SubscriptionPlanId) {
  return PLAN_CATALOG[plan].name;
}

/** Paid plans are not available yet, so no paid quota is granted by this app. */
export function getEnforcedQuotaLimit(resource: QuotaResource) {
  return FREE_PLAN_LIMITS[resource];
}

export function getPlanLimit(plan: SubscriptionPlanId, resource: QuotaResource) {
  const definition = PLAN_CATALOG[plan];
  if (definition.limits) return definition.limits[resource];
  return FREE_PLAN_LIMITS[resource];
}

/** True only for a live, purchasable plan. Paid tiers stay false until billing ships. */
export function isPlanPurchasable(plan: SubscriptionPlanId) {
  return PLAN_CATALOG[plan].purchaseAvailable === true && PLAN_CATALOG[plan].availability === "available";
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
  resetAt?: Date;
}) {
  const requested = input.requested ?? 1;
  const limit = getEnforcedQuotaLimit(input.resource);
  if (input.current + requested <= limit) return;

  const plan = input.plan ?? FREE_PLAN_ID;
  const currentPlanName = getPlanName(plan);
  const message = `The ${currentPlanName} plan allows ${limit} ${QUOTA_LABELS[input.resource]}. You currently use ${input.current}; this action would add ${requested}. Your existing data is unchanged.`;
  throw new QuotaExceededError({
    resource: input.resource,
    limit,
    current: input.current,
    requested,
    plan,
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
  readonly resetAt?: Date;

  constructor(input: {
    resource: QuotaResource;
    limit: number;
    current: number;
    requested: number;
    plan: SubscriptionPlanId;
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
    this.resetAt = input.resetAt;
  }
}
