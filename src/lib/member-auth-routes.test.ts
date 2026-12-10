import { describe, expect, it } from "vitest";
import { isAllowedMemberAuthRoute } from "@/lib/member-auth-routes";

describe("member auth route allowlist", () => {
  it("allows the email/password and active-session operations Contact Book uses", () => {
    expect(isAllowedMemberAuthRoute("POST", ["sign-in", "email"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["sign-up", "email"])).toBe(true);
    expect(isAllowedMemberAuthRoute("GET", ["get-session"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["sign-out"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["change-password"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["update-user"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["delete-user"])).toBe(true);
    expect(isAllowedMemberAuthRoute("GET", ["list-sessions"])).toBe(true);
    expect(isAllowedMemberAuthRoute("POST", ["revoke-session"])).toBe(true);
  });

  it("rejects social/Google, verification, magic-link, OTP, admin, and wrong-method endpoints", () => {
    expect(isAllowedMemberAuthRoute("POST", ["sign-in", "social"])).toBe(false);
    expect(isAllowedMemberAuthRoute("POST", ["sign-in", "email-otp"])).toBe(false);
    expect(isAllowedMemberAuthRoute("POST", ["sign-in", "magic-link"])).toBe(false);
    expect(isAllowedMemberAuthRoute("GET", ["verify-email"])).toBe(false);
    expect(isAllowedMemberAuthRoute("POST", ["send-verification-email"])).toBe(false);
    expect(isAllowedMemberAuthRoute("POST", ["admin", "create-user"])).toBe(false);
    expect(isAllowedMemberAuthRoute("GET", ["sign-in", "email"])).toBe(false);
    expect(isAllowedMemberAuthRoute("POST", ["get-session"])).toBe(false);
  });
});
