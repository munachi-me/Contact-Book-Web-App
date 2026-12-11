export const SUBSCRIPTION_PLAN_IDS = ["free", "plus", "pro"] as const;

export type SubscriptionPlanId = (typeof SUBSCRIPTION_PLAN_IDS)[number];

export const QUOTA_RESOURCES = [
  "contacts",
  "groups",
  "companies",
  "activeSharingRelationships",
  "pendingInvitations",
  "csvImportsPerMonth",
  "vcardImportsPerMonth",
] as const;

export type QuotaResource = (typeof QUOTA_RESOURCES)[number];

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

export const PLAN_FEATURES = [
  "contactPhotos",
  "memberProfilePhoto",
  "sharing",
  "csvImport",
  "vcardImport",
  "exports",
  "birthdayReminders",
  "searchFiltering",
  "contactNotes",
  "groupManagement",
  "companyManagement",
  "advancedOrganization",
  "prioritySupport",
] as const;

export type PlanFeature = (typeof PLAN_FEATURES)[number];

export type PlanFeaturePermissions = Record<PlanFeature, boolean>;

export const QUOTA_LABELS: Record<QuotaResource, string> = {
  contacts: "contacts",
  groups: "groups",
  companies: "companies",
  activeSharingRelationships: "active sharing relationships",
  pendingInvitations: "pending invitations",
  csvImportsPerMonth: "CSV imports this month",
  vcardImportsPerMonth: "vCard imports this month",
};

export const FEATURE_LABELS: Record<PlanFeature, string> = {
  contactPhotos: "Contact photos",
  memberProfilePhoto: "Member profile photo",
  sharing: "Contact sharing",
  csvImport: "CSV import",
  vcardImport: "vCard import",
  exports: "CSV & vCard export",
  birthdayReminders: "Birthday reminders",
  searchFiltering: "Search and filtering",
  contactNotes: "Contact notes",
  groupManagement: "Group management",
  companyManagement: "Company management",
  advancedOrganization: "Advanced organization",
  prioritySupport: "Priority support",
};
