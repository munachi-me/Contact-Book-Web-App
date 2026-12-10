import { describe, expect, it } from "vitest";
import { getUnsharedGroupAdditions } from "@/lib/group-permissions";

describe("shared-group editor membership policy", () => {
  it("allows existing group members to remain but blocks new contacts not directly shared with the editor", () => {
    expect(getUnsharedGroupAdditions({
      requestedContactIds: ["existing", "private", "private"],
      currentContactIds: ["existing"],
      directlySharedContactIds: [],
    })).toEqual(["private"]);
  });

  it("allows newly added contacts only when they were individually shared with the editor", () => {
    expect(getUnsharedGroupAdditions({
      requestedContactIds: ["current", "shared", "not-shared"],
      currentContactIds: ["current"],
      directlySharedContactIds: ["shared"],
    })).toEqual(["not-shared"]);
  });
});
