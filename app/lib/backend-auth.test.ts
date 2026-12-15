import { describe, expect, it } from "vitest";
import { mapNestRolesToFrontend, redirectForBackendPortal } from "./backend-session";

describe("backend session role mapping", () => {
  it("maps platform admin to Platform Administrator and /platform", () => {
    const roles = mapNestRolesToFrontend(["PLATFORM_ADMIN"]);
    expect(roles).toEqual(["Platform Administrator"]);
    expect(redirectForBackendPortal("PLATFORM", roles)).toBe("/platform");
  });

  it("maps company roles to workspace roles and /dashboard", () => {
    expect(mapNestRolesToFrontend(["COMPANY_ADMIN"])).toEqual(["Management"]);
    expect(mapNestRolesToFrontend(["COMPANY_STAFF"])).toEqual([
      "Insurance Officer",
    ]);
    expect(
      redirectForBackendPortal("COMPANY", ["Management"])
    ).toBe("/dashboard");
  });
});
