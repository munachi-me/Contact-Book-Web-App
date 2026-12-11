import { normalizeEmail, normalizePhone } from "@/lib/contacts/normalize";

export type DuplicateMatchReason = "email" | "phone" | "name" | "company" | "birthday";

export type DuplicatePairInput = {
  id: string;
  name: string;
  emails: string[];
  phones: string[];
  companyId?: string | null;
  birthday?: string | null;
};

export type DuplicatePairResult = {
  score: number;
  reasons: DuplicateMatchReason[];
  strongIdentifier: boolean;
};

export type DuplicateDetectionOptions = {
  nameThreshold?: number;
  minimumScore?: number;
};

export function normalizePersonName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function bigrams(value: string) {
  const compact = value.replace(/\s+/g, "");
  if (compact.length < 2) return new Set(compact ? [compact] : []);
  const result = new Set<string>();
  for (let index = 0; index < compact.length - 1; index += 1) result.add(compact.slice(index, index + 2));
  return result;
}

export function nameSimilarity(left: string, right: string) {
  const a = normalizePersonName(left);
  const b = normalizePersonName(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const leftPairs = bigrams(a);
  const rightPairs = bigrams(b);
  let shared = 0;
  for (const pair of leftPairs) if (rightPairs.has(pair)) shared += 1;
  const dice = (2 * shared) / (leftPairs.size + rightPairs.size);
  const contains = a.includes(b) || b.includes(a) ? 0.9 : 0;
  return Math.max(dice, contains);
}

export function compareDuplicatePair(left: DuplicatePairInput, right: DuplicatePairInput, options: DuplicateDetectionOptions = {}): DuplicatePairResult | null {
  if (left.id === right.id) return null;
  const nameThreshold = options.nameThreshold ?? 0.86;
  const minimumScore = options.minimumScore ?? 50;
  const reasons: DuplicateMatchReason[] = [];

  const leftEmails = new Set(left.emails.map(normalizeEmail).filter(Boolean));
  const rightEmails = new Set(right.emails.map(normalizeEmail).filter(Boolean));
  const emailMatch = [...leftEmails].some((email) => rightEmails.has(email));

  const leftPhones = new Set(left.phones.map(normalizePhone).filter((phone) => phone.length > 3));
  const rightPhones = new Set(right.phones.map(normalizePhone).filter((phone) => phone.length > 3));
  const phoneMatch = [...leftPhones].some((phone) => rightPhones.has(phone));

  const similarity = nameSimilarity(left.name, right.name);
  const nameExact = normalizePersonName(left.name) === normalizePersonName(right.name) && Boolean(normalizePersonName(left.name));
  const nameApproximate = !nameExact && similarity >= nameThreshold;
  const sameCompany = Boolean(left.companyId && right.companyId && left.companyId === right.companyId);
  const sameBirthday = Boolean(left.birthday && right.birthday && left.birthday === right.birthday);

  let score = 0;
  if (emailMatch) { score += 60; reasons.push("email"); }
  if (phoneMatch) { score += 50; reasons.push("phone"); }
  if (nameExact) { score += 20; reasons.push("name"); }
  else if (nameApproximate) { score += 12; reasons.push("name"); }
  if (sameCompany) { score += 10; reasons.push("company"); }
  if (sameBirthday) { score += 5; reasons.push("birthday"); }

  const strongIdentifier = emailMatch || phoneMatch;
  // A shared or similar name alone is never enough to suggest a merge.
  if (!strongIdentifier && !(nameExact && sameCompany)) return null;
  if (score < minimumScore && !(nameExact && sameCompany)) return null;
  return { score: Math.min(100, score), reasons, strongIdentifier };
}
