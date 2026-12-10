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

export const PLAN_CATALOG = {
  free: {
    id: "free",
    name: "Free",
    availability: "available",
    priceLabel: "Free forever",
    description: "A thoughtful home for your personal network.",
    limits: FREE_PLAN_LIMITS,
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
    availability: "coming-soon",
    priceLabel: null,
    description: "More room for a growing circle and richer workflows.",
    limits: null,
    highlights: [
      "Planned: expanded personal directory limits",
      "Planned: more room for sharing and imports",
      "Indicative features only; final quotas and pricing are not set",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    availability: "coming-soon",
    priceLabel: null,
    description: "Planned tools for people who manage a larger network.",
    limits: null,
    highlights: [
      "Planned: the most room for your contact workflow",
      "Planned: expanded collaboration and import capacity",
      "Indicative features only; final quotas and pricing are not set",
    ],
  },
} as const;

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
