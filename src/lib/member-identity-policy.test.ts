import { describe, expect, it } from "vitest";
import {
  normalizeMemberEmail,
  resolveMemberEmailMatch,
} from "@/lib/member-identity-policy";

describe("member identity linking policy", () => {
  it("normalizes email only for lookup, not as an identity key", () => {
    expect(normalizeMemberEmail("  Legacy.User@Example.COM  ")).toBe("legacy.user@example.com");
  });

  it("accepts a single lookup candidate but fails closed on ambiguous normalized emails", () => {
    expect(resolveMemberEmailMatch([])).toEqual({ status: "none" });
    expect(resolveMemberEmailMatch([{ id: "stable-local-id" }])).toEqual({
      status: "unique",
      profile: { id: "stable-local-id" },
    });
    expect(resolveMemberEmailMatch([{ id: "one" }, { id: "two" }])).toEqual({ status: "ambiguous" });
  });

});
