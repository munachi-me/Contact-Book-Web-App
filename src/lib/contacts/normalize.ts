export function normalizePhone(value: string) {
  return value.trim().replace(/(?!^\+)\D/g, "").replace(/^00/, "+");
}

export function normalizeEmail(value: string) {
  return value.trim().toLocaleLowerCase("en-US");
}

export function displayName(input: { firstName?: string | null; middleName?: string | null; lastName?: string | null; displayName?: string | null }) {
  return input.displayName?.trim() || [input.firstName, input.middleName, input.lastName].filter(Boolean).join(" ").trim();
}

export function escapeCsvCell(value: unknown) {
  let cell = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+@\-]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}

export function normalizeBirthday(value: string | null | undefined, hasYear = true) {
  if (!value) return { birthday: null, birthdayHasYear: true };
  if (/^\d{2}-\d{2}$/.test(value)) return { birthday: `2000-${value}`, birthdayHasYear: false };
  return { birthday: value, birthdayHasYear: hasYear };
}
