export type ParsedVCard = {
  firstName: string;
  middleName: string | null;
  lastName: string | null;
  displayName: string | null;
  jobTitle: string | null;
  website: string | null;
  birthday: string | null;
  birthdayHasYear: boolean;
  phones: { value: string; label: string }[];
  emails: { value: string; label: string }[];
  addresses: { label: string; line1: string | null; line2: string | null; city: string | null; region: string | null; postalCode: string | null; country: string | null }[];
  socialLinks: { platform: string; url: string }[];
  labels: string[];
  isFavorite: boolean;
  companyId: null;
  organization: string | null;
};

function unescapeText(value: string) {
  return value.replace(/\\[nN]/g, "\n").replace(/\\([\\;,])/g, "$1");
}

function normalizeBirthday(value: string): { birthday: string; hasYear: boolean } {
  const text = value.trim();
  const monthDay = text.match(/^--(\d{2})(\d{2})$/);
  if (monthDay) return { birthday: `${monthDay[1]}-${monthDay[2]}`, hasYear: false };
  const raw = text.replaceAll("-", "");
  if (/^\d{8}$/.test(raw)) return { birthday: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`, hasYear: true };
  if (/^\d{4}$/.test(raw)) return { birthday: `${raw.slice(0, 4)}-01-01`, hasYear: true };
  return { birthday: "", hasYear: true };
}

export function parseVCard(text: string): ParsedVCard[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const cards: string[][] = [];
  let current: string[] | null = null;
  for (const line of unfolded.split(/\r?\n/)) {
    if (/^BEGIN:VCARD\s*$/i.test(line.trim())) { current = []; continue; }
    if (/^END:VCARD\s*$/i.test(line.trim())) { if (current) cards.push(current); current = null; continue; }
    if (current && line.trim()) current.push(line);
  }
  return cards.map((lines) => {
    const props = new Map<string, { value: string; params: string[] }[]>();
    for (const line of lines) {
      const separator = line.indexOf(":");
      if (separator < 1) continue;
      const descriptor = line.slice(0, separator).split(";");
      const key = descriptor[0]?.split(".").at(-1)?.toUpperCase();
      if (!key) continue;
      const params = descriptor.slice(1).map((item) => item.toLowerCase());
      const value = line.slice(separator + 1);
      props.set(key, [...(props.get(key) ?? []), { value, params }]);
    }
    const first = (key: string) => props.get(key)?.[0]?.value ?? "";
    const n = first("N").split(";").map(unescapeText);
    const name = unescapeText(first("FN"));
    const firstName = n[1]?.trim() || name.split(/\s+/)[0] || "";
    const lastName = n[0]?.trim() || name.split(/\s+/).slice(1).join(" ") || null;
    const middleName = n[2]?.trim() || null;
    const tel = (props.get("TEL") ?? []).map((entry) => ({ value: unescapeText(entry.value.replace(/^tel:/i, "")), label: entry.params.find((param) => param.startsWith("type="))?.slice(5).split(",")[0] || "mobile" })).filter((entry) => entry.value);
    const emails = (props.get("EMAIL") ?? []).map((entry) => ({ value: unescapeText(entry.value), label: entry.params.find((param) => param.startsWith("type="))?.slice(5).split(",")[0] || "work" })).filter((entry) => entry.value);
    const addresses = (props.get("ADR") ?? []).map((entry) => {
      const parts = entry.value.split(";").map(unescapeText);
      return { label: entry.params.find((param) => param.startsWith("type="))?.slice(5).split(",")[0] || "home", line1: parts[2] || null, line2: null, city: parts[3] || null, region: parts[4] || null, postalCode: parts[5] || null, country: parts[6] || null };
    });
    const birthday = normalizeBirthday(first("BDAY"));
    const org = unescapeText(first("ORG").split(";")[0] ?? "");
    return {
      firstName: firstName || "Imported contact",
      middleName,
      lastName,
      displayName: name || null,
      jobTitle: unescapeText(first("TITLE")) || null,
      website: unescapeText(first("URL")) || null,
      birthday: birthday.birthday || null,
      phones: tel,
      emails,
      addresses,
      socialLinks: props.has("X-SOCIALPROFILE") ? (props.get("X-SOCIALPROFILE") ?? []).map((entry) => ({ platform: "Social", url: unescapeText(entry.value) })).filter((entry) => entry.url.startsWith("https://") || entry.url.startsWith("http://")) : [],
      labels: [],
      birthdayHasYear: birthday.hasYear,
      isFavorite: false,
      companyId: null,
      organization: org || null,
    };
  });
}
