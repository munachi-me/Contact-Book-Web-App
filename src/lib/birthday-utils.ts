export type BirthdayContact = { id: string; firstName: string; lastName: string | null; displayName: string | null; birthday: string };

export function todayInTimezone(timezone: string, instant = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}`;
  }
}

function nextBirthdayDate(birthday: string, today: string) {
  const [, month, day] = birthday.split("-").map(Number);
  const currentYear = Number(today.slice(0, 4));
  const thisYear = `${currentYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const adjustedThisYear = month === 2 && day === 29 && new Date(Date.UTC(currentYear, 1, 29)).getUTCMonth() !== 1
    ? `${currentYear}-03-01` : thisYear;
  const chosen = adjustedThisYear < today ? currentYear + 1 : currentYear;
  const next = month === 2 && day === 29 && new Date(Date.UTC(chosen, 1, 29)).getUTCMonth() !== 1
    ? `${chosen}-03-01` : `${chosen}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const start = Date.parse(`${today}T00:00:00Z`);
  const end = Date.parse(`${next}T00:00:00Z`);
  return { date: next, year: chosen, daysUntil: Math.round((end - start) / 86_400_000) };
}

export function calculateBirthdayDates(input: BirthdayContact[], today: string) {
  return input.map((contact) => ({ ...contact, ...nextBirthdayDate(contact.birthday, today) }))
    .sort((left, right) => left.daysUntil - right.daysUntil || left.firstName.localeCompare(right.firstName));
}
