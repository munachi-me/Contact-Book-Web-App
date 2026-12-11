import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional().transform((value) => value || null);

function isValidCalendarDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const monthDays = [31, year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= monthDays[month - 1]!;
}

export const isoCalendarDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidCalendarDate, "Enter a valid calendar date.");
export const timezoneSchema = z.string().trim().min(1).max(80).refine((timezone) => {
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); return true; }
  catch { return false; }
}, "Enter a valid IANA timezone.");

const dateTimeString = z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date and time.").transform((value) => new Date(value));

const monthDaySchema = z.string().regex(/^\d{2}-\d{2}$/, "Enter a full date or a month and day.").refine((value) => {
  const [month, day] = value.split("-").map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}, "Enter a valid month and day.");

export const contactInputSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(120),
  middleName: optionalText(120),
  lastName: optionalText(120),
  displayName: optionalText(240),
  jobTitle: optionalText(160),
  website: z.union([z.string().trim().url().max(2048), z.literal("")]).nullable().optional().transform((value) => value || null),
  birthday: z.union([isoCalendarDateSchema, monthDaySchema, z.literal("")]).nullable().optional().transform((value) => value || null),
  birthdayHasYear: z.boolean().optional().default(true),
  companyId: z.string().uuid().nullable().optional(),
  isFavorite: z.boolean().optional().default(false),
  phones: z.array(z.object({ value: z.string().trim().min(1).max(60), label: z.string().trim().min(1).max(40).default("mobile") })).max(8).default([]),
  emails: z.array(z.object({ value: z.string().trim().email().max(320), label: z.string().trim().min(1).max(40).default("work") })).max(8).default([]),
  addresses: z.array(z.object({
    label: z.string().trim().min(1).max(40).default("home"),
    line1: optionalText(240),
    line2: optionalText(240),
    city: optionalText(120),
    region: optionalText(120),
    postalCode: optionalText(32),
    country: optionalText(120),
  })).max(5).default([]),
  socialLinks: z.array(z.object({ platform: z.string().trim().min(1).max(60), url: z.string().trim().url().max(2048) })).max(10).default([]),
  labels: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  customFields: z.record(z.string().uuid(), z.string().max(5000).nullable()).optional().default({}),
});

export const companyInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  industry: optionalText(120),
  website: z.union([z.string().trim().url().max(2048), z.literal("")]).nullable().optional().transform((value) => value || null),
  email: z.union([z.string().trim().email().max(320), z.literal("")]).nullable().optional().transform((value) => value || null),
  phone: optionalText(60),
  addressLine1: optionalText(240),
  addressLine2: optionalText(240),
  city: optionalText(120),
  region: optionalText(120),
  postalCode: optionalText(32),
  country: optionalText(120),
  description: optionalText(1000),
  notes: optionalText(5000),
});

export const groupInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: optionalText(500),
  color: z.enum(["gold", "blue", "violet", "amber", "rose", "slate"]).default("gold"),
  icon: z.enum(["users", "briefcase", "heart", "star", "home", "sparkles"]).default("users"),
  contactIds: z.array(z.string().uuid()).max(500).optional().default([]),
});

export const noteInputSchema = z.object({
  content: z.string().trim().min(1).max(10000),
  visibility: z.enum(["private", "shared"]).default("private"),
});

export const invitationInputSchema = z.object({
  email: z.string().trim().email().max(320),
  resourceType: z.enum(["contact", "group"]),
  resourceId: z.string().uuid(),
  permission: z.enum(["viewer", "editor"]).default("viewer"),
  expiresAt: dateTimeString.nullable().optional(),
});

export const preferencesInputSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  timezone: timezoneSchema.optional(),
  birthdayReminderDays: z.array(z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7)])).max(4).optional(),
  inAppNotifications: z.boolean().optional(),
});

export const memberRegistrationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
});

export const memberLoginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

export const memberPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});

export const memberCredentialSetupSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: z.string().min(12).max(128),
});

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(128),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const timelineEntryInputSchema = z.object({
  kind: z.enum(["note", "interaction", "met", "call", "email", "meeting", "follow_up", "other"]).default("interaction"),
  title: z.string().trim().min(1).max(160),
  content: z.string().trim().max(10000).nullable().optional().transform((value) => value || null),
  occurredAt: dateTimeString,
  visibility: z.enum(["private", "shared"]).default("shared"),
});

export const reminderInputSchema = z.object({
  contactId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).nullable().optional().transform((value) => value || null),
  dueAt: dateTimeString,
  timezone: timezoneSchema.optional(),
});

export const reminderUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(5000).nullable().optional().transform((value) => value === undefined ? undefined : value || null),
  dueAt: dateTimeString.optional(),
  timezone: timezoneSchema.optional(),
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
});

export const savedViewInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  filters: z.record(z.string(), z.union([z.string(), z.boolean(), z.number(), z.null()])).default({}),
  isPinned: z.boolean().optional().default(false),
});

export const savedViewUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  filters: z.record(z.string(), z.union([z.string(), z.boolean(), z.number(), z.null()])).optional(),
  isPinned: z.boolean().optional(),
});

export const customFieldInputSchema = z.object({
  key: z.string().trim().min(1).max(40).regex(/^[a-z][a-z0-9_]*$/, "Use lowercase letters, numbers, and underscores."),
  label: z.string().trim().min(1).max(80),
  fieldType: z.enum(["text", "number", "date", "dropdown", "checkbox", "url"]),
  options: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  required: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().min(0).max(1000).optional().default(0),
});

export const customFieldUpdateSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  fieldType: z.enum(["text", "number", "date", "dropdown", "checkbox", "url"]).optional(),
  options: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  required: z.boolean().optional(),
  displayOrder: z.coerce.number().int().min(0).max(1000).optional(),
});

export const customFieldValueSchema = z.record(z.string().uuid(), z.string().max(5000).nullable());
