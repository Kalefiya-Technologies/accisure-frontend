import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BACKEND_SESSION_EVENT,
  backendTokensRemembered,
  clearBackendTokens,
  frontendPermissionsFromClaims,
  mapNestRolesToFrontend,
  redirectForBackendPortal,
  saveBackendTokens,
} from "./backend-session";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, String(value)),
    removeItem: (key) => void values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

function tokensFor(sub: string) {
  const payload = Buffer.from(JSON.stringify({ sub, portal: "COMPANY" })).toString("base64url");
  return {
    accessToken: `header.${payload}.signature`,
    refreshToken: "refresh",
    expiresIn: 900,
    tokenType: "Bearer" as const,
  };
}

describe("backend session role mapping", () => {
  it("maps platform admin to Platform Administrator and /platform", () => {
    const roles = mapNestRolesToFrontend(["PLATFORM_ADMIN"]);
    expect(roles).toEqual(["Platform Administrator"]);
    expect(redirectForBackendPortal("PLATFORM", roles)).toBe("/platform");
  });

  it("maps RSIFS roles to the RSIFS workspace", () => {
    const roles = mapNestRolesToFrontend(["RSIFS_ADMIN"]);
    expect(roles).toEqual(["RSIFS Administrator"]);
    expect(redirectForBackendPortal("RSIFS", roles)).toBe("/rsifs");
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

  it("maps every C1 company role once", () => {
    expect(
      mapNestRolesToFrontend([
        "UNDERWRITER",
        "AUDITOR",
        "COMPANY_STAFF",
        "INSURANCE_OFFICER",
        "PAYMENT_ADMINISTRATOR",
        "CUSTOMER_SERVICE",
      ])
    ).toEqual([
      "Underwriter",
      "Auditor",
      "Insurance Officer",
      "Payment Administrator",
      "Customer Service",
    ]);
    expect(mapNestRolesToFrontend(["MANAGEMENT", "COMPANY_ADMIN"])).toEqual([
      "Management",
    ]);
  });
});

describe("frontendPermissionsFromClaims", () => {
  it("keeps known permissions and derives the screens they unlock", () => {
    expect(
      frontendPermissionsFromClaims({
        sub: "user-1",
        portal: "COMPANY",
        roles: ["COMPANY_ADMIN"],
        insurerId: "company-1",
        permissions: [
          "company.users.write",
          "customer:view",
          "premium-rule:approve",
          "made:up",
        ],
      })
    ).toEqual([
      "customer:view",
      "premium-rule:approve",
      "user:manage",
      "premium-rule:view",
    ]);
  });

  it("passes the accident category permission through", () => {
    expect(
      frontendPermissionsFromClaims({
        sub: "user-1",
        portal: "COMPANY",
        roles: ["COMPANY_ADMIN"],
        insurerId: "company-1",
        permissions: ["accident:view", "accident-category:manage"],
      })
    ).toEqual(["accident:view", "accident-category:manage"]);
  });
});

describe("backend session change event", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubWindow() {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
      dispatchEvent,
    });
    return dispatchEvent;
  }

  it("announces sign-in and sign-out but not a token refresh", () => {
    const dispatchEvent = stubWindow();
    saveBackendTokens(tokensFor("user-1"), "COMPANY", true);
    saveBackendTokens(tokensFor("user-1"), "COMPANY", true);
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent.mock.calls[0][0].type).toBe(BACKEND_SESSION_EVENT);
    expect(backendTokensRemembered()).toBe(true);

    clearBackendTokens();
    clearBackendTokens();
    expect(dispatchEvent).toHaveBeenCalledTimes(2);
  });

  it("announces a different user in the same portal", () => {
    const dispatchEvent = stubWindow();
    saveBackendTokens(tokensFor("user-1"), "COMPANY", false);
    saveBackendTokens(tokensFor("user-2"), "COMPANY", false);
    expect(dispatchEvent).toHaveBeenCalledTimes(2);
    expect(backendTokensRemembered()).toBe(false);
  });
});
