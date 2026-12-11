import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  PlanFeaturePermissions,
  PlanLimits,
  SubscriptionPlanId,
} from "@/lib/subscriptions/plan-types";

export const memberStatusEnum = pgEnum("member_status", ["active", "suspended"]);
export const contactImportFormatEnum = pgEnum("contact_import_format", ["csv", "vcard"]);
export const noteVisibilityEnum = pgEnum("note_visibility", ["private", "shared"]);
export const sharePermissionEnum = pgEnum("share_permission", ["viewer", "editor"]);
export const shareResourceEnum = pgEnum("share_resource", ["contact", "group"]);
export const invitationStatusEnum = pgEnum("invitation_status", ["pending", "accepted", "declined", "cancelled"]);
export const notificationTypeEnum = pgEnum("notification_type", ["birthday", "share_invitation", "reminder", "system"]);
export const reminderStatusEnum = pgEnum("reminder_status", ["pending", "completed", "cancelled"]);
export const customFieldTypeEnum = pgEnum("custom_field_type", ["text", "number", "date", "dropdown", "checkbox", "url"]);

export const plans = pgTable("plans", {
  id: text("id").$type<SubscriptionPlanId>().primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  tagline: varchar("tagline", { length: 160 }).notNull().default(""),
  description: varchar("description", { length: 1000 }).notNull().default(""),
  displayLabel: varchar("display_label", { length: 80 }).notNull().default(""),
  badgeLabel: varchar("badge_label", { length: 40 }),
  displayOrder: integer("display_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  isPublic: boolean("is_public").notNull().default(true),
  assignable: boolean("assignable").notNull().default(true),
  comingSoon: boolean("coming_soon").notNull().default(false),
  registrationOpen: boolean("registration_open").notNull().default(false),
  purchaseAvailable: boolean("purchase_available").notNull().default(false),
  priceDisplay: varchar("price_display", { length: 80 }).notNull().default(""),
  priceLabel: varchar("price_label", { length: 80 }),
  priceNote: varchar("price_note", { length: 240 }).notNull().default(""),
  billingInterval: varchar("billing_interval", { length: 20 }),
  limits: jsonb("limits").$type<PlanLimits>().notNull(),
  features: jsonb("features").$type<PlanFeaturePermissions>().notNull(),
  storageLimitBytes: bigint("storage_limit_bytes", { mode: "number" }),
  maxImageUploadBytes: integer("max_image_upload_bytes").notNull().default(2 * 1024 * 1024),
  maxProfilePictures: integer("max_profile_pictures").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("plans_display_order_idx").on(table.displayOrder),
]);

export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Member credentials and sessions are owned by Contact Book. The legacy
// emailVerified column is retained for existing profile compatibility, but no
// email-verification workflow is used.
export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  passwordHash: varchar("password_hash", { length: 100 }),
  requiresCredentialSetup: boolean("requires_credential_setup").notNull().default(true),
  credentialSetupTokenHash: varchar("credential_setup_token_hash", { length: 128 }),
  credentialSetupExpiresAt: timestamp("credential_setup_expires_at", { withTimezone: true }),
  sessionVersion: integer("session_version").notNull().default(0),
  avatarKey: varchar("avatar_key", { length: 512 }),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
  status: memberStatusEnum("status").notNull().default("active"),
  subscriptionPlan: text("subscription_plan").$type<SubscriptionPlanId>().notNull().default("free").references(() => plans.id, { onDelete: "restrict" }),
  timezone: varchar("timezone", { length: 80 }).notNull().default("UTC"),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
}, (table) => [
  index("user_status_created_idx").on(table.status, table.createdAt),
  uniqueIndex("user_credential_setup_token_idx").on(table.credentialSetupTokenHash),
]);

export const memberSessions = pgTable("member_sessions", {
  id: uuid("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  userAgent: varchar("user_agent", { length: 512 }),
  ipAddress: varchar("ip_address", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [
  uniqueIndex("member_sessions_token_hash_idx").on(table.tokenHash),
  index("member_sessions_user_created_idx").on(table.userId, table.createdAt),
  index("member_sessions_expiry_idx").on(table.expiresAt),
]);

export const memberLoginAttempts = pgTable("member_login_attempts", {
  key: varchar("key", { length: 128 }).primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  firstAttemptAt: timestamp("first_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  blockedUntil: timestamp("blocked_until", { withTimezone: true }),
});

export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 160 }).notNull(),
  industry: varchar("industry", { length: 120 }),
  website: varchar("website", { length: 2048 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 60 }),
  addressLine1: varchar("address_line1", { length: 240 }),
  addressLine2: varchar("address_line2", { length: 240 }),
  city: varchar("city", { length: 120 }),
  region: varchar("region", { length: 120 }),
  postalCode: varchar("postal_code", { length: 32 }),
  country: varchar("country", { length: 120 }),
  description: varchar("description", { length: 1000 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("companies_owner_name_idx").on(table.ownerId, table.name), index("companies_owner_idx").on(table.ownerId)]);


export const contacts = pgTable("contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  firstName: varchar("first_name", { length: 120 }).notNull(),
  middleName: varchar("middle_name", { length: 120 }),
  lastName: varchar("last_name", { length: 120 }),
  displayName: varchar("display_name", { length: 240 }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  jobTitle: varchar("job_title", { length: 160 }),
  website: varchar("website", { length: 2048 }),
  imageKey: varchar("image_key", { length: 512 }),
  birthday: date("birthday", { mode: "string" }),
  birthdayHasYear: boolean("birthday_has_year").notNull().default(true),
  isFavorite: boolean("is_favorite").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("contacts_owner_name_idx").on(table.ownerId, table.lastName, table.firstName),
  index("contacts_owner_birthday_idx").on(table.ownerId, table.birthday),
  index("contacts_owner_favorite_idx").on(table.ownerId, table.isFavorite),
  index("contacts_company_idx").on(table.companyId),
]);

export const contactPhones = pgTable("contact_phones", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  value: varchar("value", { length: 60 }).notNull(),
  normalized: varchar("normalized", { length: 60 }).notNull(),
  label: varchar("label", { length: 40 }).notNull().default("mobile"),
}, (table) => [index("contact_phones_contact_idx").on(table.contactId), index("contact_phones_normalized_idx").on(table.normalized)]);

export const contactEmails = pgTable("contact_emails", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  value: varchar("value", { length: 320 }).notNull(),
  normalized: varchar("normalized", { length: 320 }).notNull(),
  label: varchar("label", { length: 40 }).notNull().default("work"),
}, (table) => [index("contact_emails_contact_idx").on(table.contactId), index("contact_emails_normalized_idx").on(table.normalized)]);

export const contactAddresses = pgTable("contact_addresses", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  label: varchar("label", { length: 40 }).notNull().default("home"),
  line1: varchar("line1", { length: 240 }),
  line2: varchar("line2", { length: 240 }),
  city: varchar("city", { length: 120 }),
  region: varchar("region", { length: 120 }),
  postalCode: varchar("postal_code", { length: 32 }),
  country: varchar("country", { length: 120 }),
}, (table) => [index("contact_addresses_contact_idx").on(table.contactId)]);

export const contactSocialLinks = pgTable("contact_social_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 60 }).notNull(),
  url: varchar("url", { length: 2048 }).notNull(),
}, (table) => [index("contact_social_links_contact_idx").on(table.contactId)]);

export const contactLabels = pgTable("contact_labels", {
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  label: varchar("label", { length: 50 }).notNull(),
}, (table) => [primaryKey({ columns: [table.contactId, table.label] })]);

export const contactNotes = pgTable("contact_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  visibility: noteVisibilityEnum("visibility").notNull().default("private"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("contact_notes_contact_idx").on(table.contactId), index("contact_notes_owner_idx").on(table.ownerId)]);

export const groups = pgTable("groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  description: varchar("description", { length: 500 }),
  color: varchar("color", { length: 24 }).notNull().default("blue"),
  icon: varchar("icon", { length: 40 }).notNull().default("users"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("groups_owner_name_idx").on(table.ownerId, table.name), index("groups_owner_idx").on(table.ownerId)]);

export const groupMembers = pgTable("group_members", {
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.groupId, table.contactId] }), index("group_members_contact_idx").on(table.contactId)]);

export const contactShares = pgTable("contact_shares", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientId: text("recipient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permission: sharePermissionEnum("permission").notNull().default("viewer"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("contact_share_unique_idx").on(table.contactId, table.recipientId), index("contact_share_recipient_idx").on(table.recipientId), index("contact_share_owner_idx").on(table.ownerId)]);

export const groupShares = pgTable("group_shares", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientId: text("recipient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permission: sharePermissionEnum("permission").notNull().default("viewer"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("group_share_unique_idx").on(table.groupId, table.recipientId), index("group_share_recipient_idx").on(table.recipientId), index("group_share_owner_idx").on(table.ownerId)]);

export const shareInvitations = pgTable("share_invitations", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientEmail: varchar("recipient_email", { length: 320 }).notNull(),
  recipientId: text("recipient_id").references(() => users.id, { onDelete: "cascade" }),
  resourceType: shareResourceEnum("resource_type").notNull(),
  resourceId: uuid("resource_id").notNull(),
  permission: sharePermissionEnum("permission").notNull().default("viewer"),
  status: invitationStatusEnum("status").notNull().default("pending"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("share_invitation_recipient_idx").on(table.recipientEmail, table.status), index("share_invitation_owner_idx").on(table.ownerId, table.status)]);

// One row is written for each contact import that successfully inserts at
// least one contact. Preview requests and failed/empty imports are not usage.
export const contactImportEvents = pgTable("contact_import_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  format: contactImportFormatEnum("format").notNull(),
  importedCount: integer("imported_count").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  status: varchar("status", { length: 20 }).notNull().default("completed"),
  invalidCount: integer("invalid_count").notNull().default(0),
  skippedCount: integer("skipped_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("contact_import_events_user_created_idx").on(table.userId, table.createdAt),
  index("contact_import_events_user_format_created_idx").on(table.userId, table.format, table.createdAt),
]);

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  action: varchar("action", { length: 80 }).notNull(),
  resourceType: varchar("resource_type", { length: 50 }).notNull(),
  resourceId: varchar("resource_id", { length: 80 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("activity_user_created_idx").on(table.userId, table.createdAt)]);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  body: varchar("body", { length: 500 }).notNull(),
  resourceId: varchar("resource_id", { length: 80 }),
  reminderKey: varchar("reminder_key", { length: 240 }),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("notifications_user_created_idx").on(table.userId, table.createdAt), uniqueIndex("notification_reminder_key_idx").on(table.userId, table.reminderKey)]);

export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  theme: varchar("theme", { length: 12 }).notNull().default("system"),
  timezone: varchar("timezone", { length: 80 }).notNull().default("UTC"),
  birthdayReminderDays: integer("birthday_reminder_days").array().notNull().default([0, 1, 3, 7]),
  inAppNotifications: boolean("in_app_notifications").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contactTimelineEntries = pgTable("contact_timeline_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 40 }).notNull().default("interaction"),
  title: varchar("title", { length: 160 }).notNull(),
  content: text("content"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  visibility: noteVisibilityEnum("visibility").notNull().default("shared"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("contact_timeline_contact_occurred_idx").on(table.contactId, table.occurredAt),
  index("contact_timeline_owner_created_idx").on(table.ownerId, table.createdAt),
]);

export const contactReminders = pgTable("contact_reminders", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  timezone: varchar("timezone", { length: 80 }).notNull().default("UTC"),
  status: reminderStatusEnum("status").notNull().default("pending"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("contact_reminders_owner_due_idx").on(table.ownerId, table.status, table.dueAt),
  index("contact_reminders_contact_due_idx").on(table.contactId, table.dueAt),
]);

export const savedContactViews = pgTable("saved_contact_views", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  filters: jsonb("filters").$type<Record<string, string | boolean | number | null>>().notNull().default({}),
  isPinned: boolean("is_pinned").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("saved_views_owner_name_idx").on(table.ownerId, table.name),
  index("saved_views_owner_updated_idx").on(table.ownerId, table.updatedAt),
]);

export const customFieldDefinitions = pgTable("custom_field_definitions", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  key: varchar("key", { length: 40 }).notNull(),
  label: varchar("label", { length: 80 }).notNull(),
  fieldType: customFieldTypeEnum("field_type").notNull().default("text"),
  options: jsonb("options").$type<string[]>().notNull().default([]),
  required: boolean("required").notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("custom_field_owner_key_idx").on(table.ownerId, table.key),
  index("custom_field_owner_order_idx").on(table.ownerId, table.displayOrder),
]);

export const contactCustomFieldValues = pgTable("contact_custom_field_values", {
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  fieldId: uuid("field_id").notNull().references(() => customFieldDefinitions.id, { onDelete: "cascade" }),
  value: text("value"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.contactId, table.fieldId] }), index("contact_custom_values_field_idx").on(table.fieldId)]);

export const duplicateIgnores = pgTable("duplicate_ignores", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  contactAId: uuid("contact_a_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  contactBId: uuid("contact_b_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("duplicate_ignores_pair_idx").on(table.ownerId, table.contactAId, table.contactBId),
  index("duplicate_ignores_owner_idx").on(table.ownerId),
]);

export const contactMergeEvents = pgTable("contact_merge_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  primaryContactId: uuid("primary_contact_id").notNull(),
  secondaryContactId: uuid("secondary_contact_id").notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
}, (table) => [index("contact_merge_owner_created_idx").on(table.ownerId, table.createdAt)]);

export const adminSessions = pgTable("admin_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("admin_sessions_expiry_idx").on(table.expiresAt)]);

export const adminLoginAttempts = pgTable("admin_login_attempts", {
  key: varchar("key", { length: 128 }).primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  firstAttemptAt: timestamp("first_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  blockedUntil: timestamp("blocked_until", { withTimezone: true }),
});

export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  adminUsername: varchar("admin_username", { length: 100 }).notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  resourceType: varchar("resource_type", { length: 60 }).notNull(),
  resourceId: varchar("resource_id", { length: 100 }),
  affectedMemberId: text("affected_member_id").references(() => users.id, { onDelete: "set null" }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  outcome: varchar("outcome", { length: 24 }).notNull().default("success"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("admin_audit_created_idx").on(table.createdAt),
  index("admin_audit_member_idx").on(table.affectedMemberId, table.createdAt),
  index("admin_audit_action_idx").on(table.action),
]);
