export type UserEmailMatch<T> =
  | { status: "none" }
  | { status: "unique"; profile: T }
  | { status: "ambiguous" };

export function normalizeMemberEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * Email is not a stable identity key. Only treat it as a lookup hint when it
 * resolves to exactly one local profile; duplicate normalized emails must be
 * reconciled rather than linked to an arbitrary row.
 */
export function resolveUserEmailMatch<T>(profiles: readonly T[]): UserEmailMatch<T> {
  if (profiles.length === 0) return { status: "none" };
  if (profiles.length > 1) return { status: "ambiguous" };
  return { status: "unique", profile: profiles[0]! };
}
