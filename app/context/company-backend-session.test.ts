import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AuthProvider,
  syncCompanyWorkspaceIdentity,
  useAuth,
} from "./AuthContext";
import type { UserAccount } from "@/app/lib/auth-types";

const STORAGE_KEY = "accisure_auth_store_v9";

let storage: Map<string, string>;

function getActions(): ReturnType<typeof useAuth> {
  let auth: ReturnType<typeof useAuth> | undefined;
  function Probe() {
    auth = useAuth();
    return null;
  }
  renderToString(createElement(AuthProvider, null, createElement(Probe)));
  if (!auth) throw new Error("AuthProvider did not render its consumer");
  return auth;
}

function encodeJwt(payload: object): string {
  return `e30.${Buffer.from(JSON.stringify(payload)).toString("base64")}.sig`;
}

beforeEach(() => {
  storage = new Map();
  const memory = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
  vi.stubEnv("NEXT_PUBLIC_USE_NEST_API", "true");
  vi.stubGlobal("window", {
    localStorage: memory,
    sessionStorage: memory,
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("company Nest session", () => {
  it("stores company legal name from company login tokens without copying the contact person", () => {
    const auth = getActions();
    const result = auth.establishBackendSession(
      {
        accessToken: encodeJwt({
          sub: "user-1",
          portal: "COMPANY",
          roles: ["COMPANY_ADMIN"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
          companyName: "kalfiya techinologu",
          contactPersonName: "Male Fiya",
        }),
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      "malefiya319@gmail.com",
      true
    );

    expect(result.ok).toBe(true);
    const persisted = JSON.parse(storage.get(STORAGE_KEY) ?? "{}") as {
      accounts?: UserAccount[];
    };
    expect(
      persisted.accounts?.find(
        (account) => account.email === "malefiya319@gmail.com"
      )
    ).toMatchObject({
      firstName: "",
      lastName: "",
      companyLegalName: "kalfiya techinologu",
      insurerId: "comp-1",
    });
  });

  it("stores the employee name from the token, not the company contact person", () => {
    const auth = getActions();
    auth.establishBackendSession(
      {
        accessToken: encodeJwt({
          sub: "user-2",
          portal: "COMPANY",
          roles: ["UNDERWRITER"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
          firstName: "kalkidan",
          lastName: "fisha",
        }),
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      "+251924704376",
      false
    );

    const persisted = JSON.parse(storage.get(STORAGE_KEY) ?? "{}") as {
      accounts?: UserAccount[];
    };
    expect(persisted.accounts?.[0]).toMatchObject({
      firstName: "kalkidan",
      lastName: "fisha",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("stores each employee's own name from the token on company login", () => {
    const auth = getActions();
    auth.establishBackendSession(
      {
        accessToken: encodeJwt({
          sub: "user-3",
          portal: "COMPANY",
          roles: ["UNDERWRITER"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
          firstName: "Split",
          lastName: "Phone",
        }),
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      "+251911889900",
      false
    );

    const persisted = JSON.parse(storage.get(STORAGE_KEY) ?? "{}") as {
      accounts?: UserAccount[];
    };
    expect(persisted.accounts?.[0]).toMatchObject({
      firstName: "Split",
      lastName: "Phone",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("sends a provisioned employee to change-password before the dashboard", () => {
    const auth = getActions();
    const result = auth.establishBackendSession(
      {
        accessToken: encodeJwt({
          sub: "user-2",
          portal: "COMPANY",
          roles: ["INSURANCE_OFFICER"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
          mustChangePassword: true,
        }),
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      "+251911000001",
      false
    );
    expect(result).toMatchObject({ ok: true, redirectTo: "/change-password" });
  });

  it("refreshes an existing company session to apply the legal name without signing in again", async () => {
    storage.set(
      STORAGE_KEY,
      JSON.stringify({
        accounts: [
          {
            id: "user-1",
            firstName: "Company",
            lastName: "Admin",
            email: "malefiya319@gmail.com",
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
        rememberedEmail: "malefiya319@gmail.com",
        verificationCodes: {},
        recoveryRequests: {},
        otpChallenges: {},
        loginAttempts: {},
      })
    );
    storage.set(
      "accisure_backend_tokens_v1",
      JSON.stringify({
        accessToken: encodeJwt({
          sub: "user-1",
          portal: "COMPANY",
          roles: ["COMPANY_ADMIN"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
        }),
        refreshToken: "refresh-old",
        expiresIn: 900,
        tokenType: "Bearer",
        portal: "COMPANY",
        savedAt: Date.now(),
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            accessToken: encodeJwt({
              sub: "user-1",
              portal: "COMPANY",
              roles: ["COMPANY_ADMIN"],
              insurerId: "comp-1",
              permissions: ["dashboard:view"],
              companyName: "kalfiya techinologu",
              contactPersonName: "malefiya abebawu",
            }),
            refreshToken: "refresh-new",
            expiresIn: 900,
            tokenType: "Bearer",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    await expect(syncCompanyWorkspaceIdentity()).resolves.toBe(true);
    const persisted = JSON.parse(storage.get(STORAGE_KEY) ?? "{}") as {
      accounts?: UserAccount[];
    };
    expect(persisted.accounts?.[0]).toMatchObject({
      firstName: "",
      lastName: "",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("refreshes a contact-person overlay so every workspace shows the signed-in employee", async () => {
    storage.set(
      STORAGE_KEY,
      JSON.stringify({
        accounts: [
          {
            id: "user-2",
            firstName: "malefiya",
            lastName: "abebawu",
            email: "+251924704376",
            phone: "+251924704376",
            password: "",
            role: "Underwriter",
            roles: ["Underwriter"],
            status: "Active",
            emailVerified: true,
            phoneVerified: true,
            createdAt: "2026-01-01T00:00:00.000Z",
            companyLegalName: "kalfiya techinologu",
          },
        ],
        currentUserId: "user-2",
        pendingEmail: null,
        pendingIdentifier: null,
        pendingAuthPurpose: null,
        pendingTotpUserId: null,
        pendingTotpIdentifier: null,
        rememberedEmail: null,
        verificationCodes: {},
        recoveryRequests: {},
        otpChallenges: {},
        loginAttempts: {},
      })
    );
    storage.set(
      "accisure_backend_tokens_v1",
      JSON.stringify({
        accessToken: encodeJwt({
          sub: "user-2",
          portal: "COMPANY",
          roles: ["UNDERWRITER"],
          insurerId: "comp-1",
          permissions: ["dashboard:view"],
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
        }),
        refreshToken: "refresh-old",
        expiresIn: 900,
        tokenType: "Bearer",
        portal: "COMPANY",
        savedAt: Date.now(),
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            accessToken: encodeJwt({
              sub: "user-2",
              portal: "COMPANY",
              roles: ["UNDERWRITER"],
              insurerId: "comp-1",
              permissions: ["dashboard:view"],
              companyName: "kalfiya techinologu",
              contactPersonName: "malefiya abebawu",
              firstName: "kalkidan",
              lastName: "fisha",
            }),
            refreshToken: "refresh-new",
            expiresIn: 900,
            tokenType: "Bearer",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    await expect(syncCompanyWorkspaceIdentity()).resolves.toBe(true);
    const persisted = JSON.parse(storage.get(STORAGE_KEY) ?? "{}") as {
      accounts?: UserAccount[];
    };
    expect(persisted.accounts?.[0]).toMatchObject({
      firstName: "kalkidan",
      lastName: "fisha",
      companyLegalName: "kalfiya techinologu",
    });
  });
});
