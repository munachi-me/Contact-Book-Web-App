import { describe, expect, it } from "vitest";
import {
  normalizeMemberEmail,
  resolveUserEmailMatch,
} from "@/lib/user-identity-policy";

describe("user identity linking policy", () => {
  it("normalizes email only for lookup, not as an identity key", () => {
    expect(normalizeMemberEmail("  Legacy.User@Example.COM  ")).toBe("legacy.user@example.com");
  });

  it("accepts a single lookup candidate but fails closed on ambiguous normalized emails", () => {
    expect(resolveUserEmailMatch([])).toEqual({ status: "none" });
    expect(resolveUserEmailMatch([{ id: "stable-local-id" }])).toEqual({
      status: "unique",
      profile: { id: "stable-local-id" },
    });
    expect(resolveUserEmailMatch([{ id: "one" }, { id: "two" }])).toEqual({ status: "ambiguous" });
  });

});
