import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import type { AdminCreateAccountPayload } from "./AuthContext";
import { generateTotpCode } from "@/app/lib/auth-core";
import type { UserAccount } from "@/app/lib/auth-types";

const storageKey = "accisure_auth_store_v2";
const password = "Password123!";
const staffPayload: AdminCreateAccountPayload = {
  firstName: "Demo",
  lastName: "Applicant",
  email: "applicant@example.com",
  phone: "555-0100",
  password,
  role: "Payment Administrator",
  roles: ["Insurance Officer", "Payment Administrator"],
  customPermissions: ["user:manage"],
};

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

function saved(): {
  accounts: UserAccount[];
  currentUserId: string | null;
  pendingEmail: string | null;
  rememberedEmail: string | null;
} {
  return JSON.parse(storage.get(storageKey) ?? "{}");
}

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AuthProvider store actions", () => {
  it("finds only Vehicle Owner accounts by normalized email and returns a safe projection", () => {
    const auth = getActions();

    expect(auth.findVehicleOwnerByEmail(" OWNER@accisure.com ")).toStrictEqual({
      id: "USR-1001",
      email: "owner@accisure.com",
    });
    expect(auth.findVehicleOwnerByEmail("officer@accisure.com")).toBeNull();
    expect(auth.findVehicleOwnerByEmail("missing@example.com")).toBeNull();
  });

  it("creates only a Vehicle Owner login from customer registration", () => {
    const extraFields = { ...staffPayload, insured: true, policyId: "DEMO-POLICY" };
    expect(getActions().registerCustomer(extraFields).ok).toBe(true);
    expect(saved().accounts[0]).toStrictEqual({
      id: expect.any(String),
      firstName: staffPayload.firstName,
      lastName: staffPayload.lastName,
      email: staffPayload.email,
      phone: staffPayload.phone,
      password,
      createdAt: expect.any(String),
      role: "Vehicle Owner",
      roles: ["Vehicle Owner"],
      customPermissions: [],
      status: "Pending",
      emailVerified: false,
    });
  });

  it("checks duplicate emails against the latest state even before React rerenders", () => {
    const auth = getActions();
    expect(auth.registerCustomer(staffPayload).ok).toBe(true);
    expect(auth.registerCustomer({ ...staffPayload, email: " APPLICANT@example.com " }).ok).toBe(false);
    expect(saved().accounts.filter(({ email }) => email === staffPayload.email)).toHaveLength(1);
  });

  it("reserves staff provisioning for an active Platform Administrator", () => {
    const auth = getActions();
    expect(auth.createAccountByAdmin(staffPayload).ok).toBe(false);
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);
    expect(auth.createAccountByAdmin(staffPayload).ok).toBe(false);
    expect(auth.login("admin@accisure.com", password)).toMatchObject({
      ok: true,
      redirectTo: "/platform",
    });
    expect(auth.createAccountByAdmin(staffPayload).ok).toBe(true);
    expect(saved().accounts[0].roles).toEqual(staffPayload.roles);
    auth.logout();
    expect(auth.createAccountByAdmin({ ...staffPayload, email: "staff2@example.com" }).ok).toBe(false);
  });

  it("does not grant staff provisioning to a non-admin with user management permission", () => {
    const auth = getActions();
    auth.login("admin@accisure.com", password);
    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], ["user:manage"]).ok).toBe(true);
    auth.login("owner@accisure.com", password);
    expect(auth.createAccountByAdmin(staffPayload).ok).toBe(false);
  });

  it.each([
    ["user:manage", "Insurance Officer"],
    ["role:manage", "Insurance Officer"],
    ["role:manage", "Payment Administrator"],
    ["user:manage", "Platform Administrator"],
    ["role:manage", "Platform Administrator"],
  ] as const)("denies a non-admin with %s a grant of %s", (permission, role) => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], [permission]).ok).toBe(true);
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);
    const before = saved();

    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner", role], [permission]).ok).toBe(false);
    expect(saved()).toEqual(before);
  });

  it.each([
    ["user:manage", "claim:create"],
    ["role:manage", "claim:view"],
    ["user:manage", "payment:process"],
    ["role:manage", "payment:view"],
    ["role:manage", "report:view"],
    ["role:manage", "manage:repairs"],
  ] as const)("denies a non-admin with %s a new custom grant of %s without changing roles", (delegated, grant) => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], [delegated]).ok).toBe(true);
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);
    const before = saved();

    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], [delegated, grant]).ok).toBe(false);
    expect(saved()).toEqual(before);
  });

  it("allows an admin to add custom permissions and a delegate to retain or remove them", () => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], ["role:manage", "manage:repairs", "claim:view"]).ok).toBe(true);
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);

    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], ["role:manage", "repair:manage", "claim:view"]).ok).toBe(true);
    expect(auth.updateAccountAccess("USR-1001", ["Vehicle Owner"], ["role:manage"]).ok).toBe(true);
    expect(saved().accounts.find(({ id }) => id === "USR-1001")?.customPermissions).toEqual(["role:manage"]);
  });

  it("lets a Platform Administrator grant insurer staff roles without combining them into the platform role", () => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    const roles = ["Insurance Officer", "Payment Administrator"] as const;
    expect(auth.updateAccountAccess("USR-1001", [...roles], []).ok).toBe(true);
    expect(saved().accounts.find(({ id }) => id === "USR-1001")).toMatchObject({
      role: "Insurance Officer",
      roles,
    });
    expect(
      auth.updateAccountAccess("USR-1001", ["Insurance Officer", "Platform Administrator"], []).ok
    ).toBe(false);
    expect(saved().accounts.find(({ id }) => id === "USR-1004")).toMatchObject({
      id: "USR-1004",
      email: "admin@accisure.com",
      role: "Platform Administrator",
      roles: ["Platform Administrator"],
    });
  });

  it("verifies and recovers a customer login using one-time mock codes", () => {
    const auth = getActions();
    const email = staffPayload.email;
    const registration = auth.registerCustomer(staffPayload);
    const verificationCode = new URL(registration.redirectTo!, "https://example.test").searchParams.get("code")!;
    expect(auth.login(email, password).redirectTo).toBe("/verify-otp");
    expect(auth.verifyEmail(email, verificationCode).ok).toBe(true);
    expect(auth.verifyEmail(email, verificationCode).ok).toBe(false);
    expect(saved()).toMatchObject({ currentUserId: null, pendingEmail: null });
    expect(auth.login(email, password).ok).toBe(true);

    auth.logout();
    const recoveryCode = auth.requestPasswordReset(email).recoveryCode!;
    expect(auth.resetPassword(email, recoveryCode, "Replacement123!").ok).toBe(true);
    expect(auth.resetPassword(email, recoveryCode, password).ok).toBe(false);
    expect(auth.login(email, password).ok).toBe(false);
    expect(auth.login(email, "Replacement123!").ok).toBe(true);
    expect(auth.changePassword("Replacement123!", password).ok).toBe(true);
  });

  it("persists an active login and clears it on logout", () => {
    const auth = getActions();
    expect(auth.login(" OWNER@accisure.com ", password, true)).toEqual({
      ok: true,
      redirectTo: "/dashboard",
    });
    expect(saved()).toMatchObject({ currentUserId: "USR-1001", rememberedEmail: "owner@accisure.com" });
    auth.logout();
    expect(saved().currentUserId).toBeNull();
  });

  it("clears an existing session on suspended login", () => {
    const auth = getActions();
    auth.login("owner@accisure.com", password);
    expect(auth.login("suspended@accisure.com", password)).toMatchObject({ ok: false, error: expect.any(String) });
    expect(saved()).toMatchObject({ currentUserId: null, pendingEmail: null });
  });

  it.each([
    [false, "/verify-otp"],
    [true, "/account-pending"],
  ])("holds a pending login with emailVerified=%s", (emailVerified, redirectTo) => {
    const auth = getActions();
    auth.login("owner@accisure.com", password);
    const previous = saved();
    const accounts = previous.accounts.map((account) =>
      account.email === "pending@accisure.com" ? { ...account, emailVerified } : account,
    );
    storage.set(storageKey, JSON.stringify({ ...previous, accounts }));
    expect(auth.login("pending@accisure.com", password)).toMatchObject({ ok: false, redirectTo });
    expect(saved()).toMatchObject({ currentUserId: null, pendingEmail: "pending@accisure.com" });
  });

  it("drops the removed Insurance Staff demo without discarding other accounts", () => {
    const auth = getActions();
    auth.login("owner@accisure.com", password);
    const previous = saved();
    const changedOwner = { ...previous.accounts.find(({ id }) => id === "USR-1001")!, firstName: "Edited" };
    const localOwner = { ...changedOwner, id: "USR-1010", email: "local@example.com", isSeed: false };
    const removedStaff = {
      ...changedOwner,
      id: "USR-DEMO-STAFF",
      email: "staff@accisure.com",
      role: "Insurance Staff",
      roles: ["Insurance Staff"],
      isSeed: true,
    };
    storage.set(storageKey, JSON.stringify({
      ...previous,
      currentUserId: "USR-DEMO-STAFF",
      rememberedEmail: "staff@accisure.com",
      accounts: [localOwner, changedOwner, removedStaff, ...previous.accounts.filter(({ id }) =>
        id !== changedOwner.id,
      )],
    }));
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);
    expect(saved().accounts.some(({ id, email }) =>
      id === "USR-DEMO-STAFF" || email === "staff@accisure.com"
    )).toBe(false);
    expect(saved().accounts).toEqual(expect.arrayContaining([changedOwner, localOwner]));
    expect(saved().currentUserId).toBe("USR-1001");
    expect(saved().rememberedEmail).toBeNull();
  });

  it("maps a stored Insurance Staff role to Insurance Officer", () => {
    const auth = getActions();
    expect(auth.login("officer@accisure.com", password).ok).toBe(true);
    const previous = saved();
    storage.set(storageKey, JSON.stringify({
      ...previous,
      accounts: previous.accounts.map((account) =>
        account.email === "officer@accisure.com"
          ? ({
              ...account,
              role: "Insurance Staff",
              roles: ["Insurance Staff"],
            } as unknown as UserAccount)
          : account
      ),
    }));
    expect(auth.login("officer@accisure.com", password).ok).toBe(true);
    expect(saved().accounts.find(({ email }) => email === "officer@accisure.com")).toMatchObject({
      role: "Insurance Officer",
      roles: ["Insurance Officer"],
    });
  });

  it("migrates a stored System Administrator without deleting the account", () => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    const previous = saved();
    const admin = previous.accounts.find(({ id }) => id === "USR-1004");
    if (!admin) throw new Error("Seed platform account is missing");
    storage.set(storageKey, JSON.stringify({
      ...previous,
      accounts: previous.accounts.map((account) => {
        if (account.id === "USR-1004") {
          return {
            ...account,
            role: "System Administrator",
            roles: ["System Administrator"],
            customPermissions: ["claim:approve", "profile:password"],
          };
        }
        if (account.id === "USR-1002") {
          return {
            ...account,
            role: "Insurance Officer",
            roles: ["Insurance Officer", "System Administrator"],
          };
        }
        return account;
      }),
    }));

    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    expect(saved().accounts.find(({ id }) => id === "USR-1004")).toMatchObject({
      id: "USR-1004",
      firstName: admin.firstName,
      lastName: admin.lastName,
      email: "admin@accisure.com",
      phone: admin.phone,
      password: admin.password,
      role: "Platform Administrator",
      roles: ["Platform Administrator"],
      customPermissions: ["profile:password"],
    });
    expect(saved().accounts.find(({ id }) => id === "USR-1002")).toMatchObject({
      id: "USR-1002",
      email: "officer@accisure.com",
      role: "Insurance Officer",
      roles: ["Insurance Officer"],
    });
  });

  it.each([
    { roles: "System Administrator" },
    { customPermissions: { invalid: true } },
  ])("restores malformed v2 access fields %j before resolving permissions", (malformedFields) => {
    const auth = getActions();
    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    const previous = saved();
    storage.set(storageKey, JSON.stringify({
      ...previous,
      accounts: previous.accounts.map((account) =>
        account.id === previous.currentUserId ? { ...account, ...malformedFields } : account,
      ),
    }));

    expect(auth.createAccountByAdmin(staffPayload).ok).toBe(true);
    expect(saved().accounts.find(({ id }) => id === previous.currentUserId)).toMatchObject({
      role: "Platform Administrator",
      roles: ["Platform Administrator"],
      customPermissions: [],
    });
  });

  it("normalizes Ethiopian +251 phone numbers on registration and login", () => {
    const auth = getActions();
    const reg = auth.registerCustomer({
      ...staffPayload,
      email: "ethiopia@example.com",
      phone: "0911 223 344",
    });
    expect(reg.ok).toBe(true);
    expect(saved().accounts[0].phone).toBe("+251911223344");
    expect(reg.redirectTo).toContain("/verify-otp");

    const code = reg.otpChallenge?.code ?? "";
    expect(auth.verifyOtp("0911223344", code, "verification").ok).toBe(true);
    expect(auth.login("0911-223-344", password).ok).toBe(true);
    expect(saved().currentUserId).toBe(saved().accounts[0].id);
  });

  it("locks an account for 15 minutes after 5 failed login attempts", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T10:00:00.000Z"));
    const auth = getActions();

    for (let i = 1; i <= 4; i += 1) {
      const attempt = auth.login("+251911201401", "WrongPassword!");
      expect(attempt.ok).toBe(false);
      expect(attempt.accountState).toBeUndefined();
      expect(attempt.remainingAttempts).toBe(5 - i);
    }

    const fifth = auth.login("0911201401", "WrongPassword!");
    expect(fifth.ok).toBe(false);
    expect(fifth.accountState).toBe("Locked");
    expect(fifth.lockDurationMinutes).toBe(15);

    // Valid password is still blocked during the 15-minute lockout window
    const blockedValid = auth.login("owner@accisure.com", password);
    expect(blockedValid.ok).toBe(false);
    expect(blockedValid.accountState).toBe("Locked");

    // Advance 15 minutes and confirm login succeeds
    vi.advanceTimersByTime(15 * 60 * 1000 + 1000);
    expect(auth.login("+251911201401", password).ok).toBe(true);
  });

  it("enforces OTP expiry, resend cooldown, rate-limit, and OTP-based login", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T10:00:00.000Z"));
    const auth = getActions();

    const issued = auth.requestOtp("0911201401", "login");
    expect(issued.ok).toBe(true);
    expect(issued.otpChallenge?.status).toBe("sent");
    const firstCode = issued.recoveryCode!;

    // Resend before 60s cooldown is rate-limited
    const tooSoon = auth.resendOtp("+251911201401", "login");
    expect(tooSoon.ok).toBe(false);
    expect(tooSoon.otpChallenge?.status).toBe("rate-limited");

    // Advance past 5-minute OTP expiry -> verify returns expired
    vi.advanceTimersByTime(5 * 60 * 1000 + 1000);
    const expiredRes = auth.verifyOtp("+251911201401", firstCode, "login");
    expect(expiredRes.ok).toBe(false);
    expect(expiredRes.otpChallenge?.status).toBe("expired");

    // Resend fresh OTP after expiry and sign in
    const reissued = auth.resendOtp("+251911201401", "login");
    expect(reissued.ok).toBe(true);
    const loginRes = auth.verifyOtp("+251911201401", reissued.recoveryCode!, "login");
    expect(loginRes.ok).toBe(true);
    expect(loginRes.redirectTo).toBe("/dashboard");
    expect(saved().currentUserId).toBe("USR-1001");
  });

  it("supports optional staff TOTP two-factor authentication and locks after 5 failed TOTP codes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T10:00:00.000Z"));
    const auth = getActions();

    // Vehicle Owner cannot configure staff TOTP
    expect(auth.login("owner@accisure.com", password).ok).toBe(true);
    expect(auth.beginTotpSetup().ok).toBe(false);

    // Staff user enables TOTP
    expect(auth.login("officer@accisure.com", password).ok).toBe(true);
    const setup = auth.beginTotpSetup();
    expect(setup.ok).toBe(true);
    const validTotp = generateTotpCode(setup.secret!, Date.now());
    expect(auth.enableTotp(setup.secret!, validTotp).ok).toBe(true);
    auth.logout();

    // Password login completes without a TOTP / guard-code step
    auth.logout();
    const step1 = auth.login("+251911201402", password);
    expect(step1.ok).toBe(true);
    expect(step1.requiresTotp).toBeFalsy();
    expect(saved().currentUserId).toBe("USR-1002");
  });

  it("registers an insurer applicant without workspace access", () => {
    const auth = getActions();
    const result = auth.registerInsurerApplicant({
      ...staffPayload,
      email: "rep@northwind.example",
      phone: "+251911555010",
    });

    expect(result.ok).toBe(true);
    expect(result.redirectTo).toContain("/verify-otp");
    expect(saved().accounts[0]).toMatchObject({
      email: "rep@northwind.example",
      role: "Insurer Applicant",
      roles: ["Insurer Applicant"],
      customPermissions: [],
      status: "Pending",
      emailVerified: false,
    });

    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    const applicantId = saved().accounts.find(
      (account) => account.email === "rep@northwind.example"
    )?.id;
    expect(
      auth.updateAccountAccess(applicantId ?? "", ["Insurance Officer"], []).ok
    ).toBe(false);
    expect(
      saved().accounts.find((account) => account.id === applicantId)?.roles
    ).toEqual(["Insurer Applicant"]);
  });

  it("preserves insurerId on invited and admin-provisioned insurer staff accounts", () => {
    const auth = getActions();
    expect(
      auth.acceptInvitedAccount({
        firstName: "Hanna",
        lastName: "Tadesse",
        email: "hanna@ethiosafe.et",
        phone: "+251911773311",
        password,
        role: "Insurance Officer",
      }).ok
    ).toBe(false);

    const accepted = auth.acceptInvitedAccount({
      firstName: "Hanna",
      lastName: "Tadesse",
      email: "hanna@ethiosafe.et",
      phone: "+251911773311",
      password,
      role: "Insurance Officer",
      insurerId: "insurer-ethiosafe",
    });
    expect(accepted.ok).toBe(true);
    expect(
      saved().accounts.find((account) => account.email === "hanna@ethiosafe.et")
        ?.insurerId
    ).toBe("insurer-ethiosafe");

    expect(auth.login("admin@accisure.com", password).ok).toBe(true);
    const created = auth.createAccountByAdmin({
      firstName: "Dawit",
      lastName: "Bekele",
      email: "dawit@nyala.et",
      phone: "+251911882200",
      password,
      role: "Underwriter",
      insurerId: "insurer-nyala",
    });
    expect(created.ok).toBe(true);
    expect(
      saved().accounts.find((account) => account.email === "dawit@nyala.et")
        ?.insurerId
    ).toBe("insurer-nyala");
  });
});
