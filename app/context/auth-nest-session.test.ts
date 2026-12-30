// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

const STORAGE_KEY = "accisure_auth_store_v9";
const TOKEN_KEY = "accisure_backend_tokens_v1";

function encodeJwt(payload: object): string {
  return `e30.${Buffer.from(JSON.stringify(payload)).toString("base64")}.sig`;
}

function seedCompanyAccount() {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      accounts: [
        {
          id: "user-1",
          firstName: "Company",
          lastName: "Admin",
          email: "company@example.com",
          phone: "",
          password: "",
          role: "Management",
          roles: ["Management"],
          status: "Active",
          emailVerified: true,
          phoneVerified: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      currentUserId: "user-1",
      pendingEmail: null,
      pendingIdentifier: null,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
      rememberedEmail: "company@example.com",
      verificationCodes: {},
      recoveryRequests: {},
      otpChallenges: {},
      loginAttempts: {},
    })
  );
}

async function readCurrentUserId(): Promise<string | null> {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  let currentUserId: string | null = null;

  function Probe() {
    currentUserId = useAuth().currentUser?.id ?? null;
    return null;
  }

  await act(async () => {
    root.render(createElement(AuthProvider, null, createElement(Probe)));
  });
  await act(async () => {
    root.unmount();
  });
  return currentUserId;
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_USE_NEST_API", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("signs out a stored company account when Nest is configured and tokens are missing", async () => {
  seedCompanyAccount();
  await expect(readCurrentUserId()).resolves.toBeNull();
});

test("keeps the company session when Nest tokens are present", async () => {
  seedCompanyAccount();
  window.localStorage.setItem(
    TOKEN_KEY,
    JSON.stringify({
      accessToken: encodeJwt({
        sub: "user-1",
        portal: "COMPANY",
        roles: ["COMPANY_ADMIN"],
        insurerId: "comp-1",
        permissions: ["dashboard:view"],
      }),
      refreshToken: "refresh",
      expiresIn: 900,
      tokenType: "Bearer",
      portal: "COMPANY",
      savedAt: Date.now(),
    })
  );

  await expect(readCurrentUserId()).resolves.toBe("user-1");
});
