import { describe, expect, it } from "vitest";
import {
  buildTotpUri,
  canAccessProtectedApp,
  customerRegistrationRole,
  generateTotpCode,
  generateTotpSecret,
  isStaffAccount,
  isValidEmail,
  isValidEthiopianPhone,
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
  normalizePermission,
  resolveEffectivePermissions,
  verifyTotpCode,
} from "./auth-core";

describe("customerRegistrationRole", () => {
  it("only assigns Vehicle Owner to public registrations", () => {
    expect(customerRegistrationRole()).toBe("Vehicle Owner");
  });
});

describe("normalizePermission", () => {
  it("maps legacy aliases", () => {
    expect(normalizePermission("view:dashboard")).toBe("dashboard:view");
    expect(normalizePermission("manage:users")).toBe("user:manage");
  });
});

describe("resolveEffectivePermissions", () => {
  const operationsPermissions = [
    "customer:view",
    "customer:create",
    "customer:edit",
    "customer:verify",
    "customer:manage-status",
    "vehicle:view",
    "vehicle:create",
    "vehicle:edit",
    "vehicle:verify",
    "policy:view",
    "policy:create",
    "policy:edit",
    "policy:activate",
    "policy:cancel",
    "premium:view",
    "premium:create",
    "premium:record-payment",
    "premium:waive",
    "premium:cancel",
  ];

  const operationsGrantsFor = (
    role:
      | "Insurance Staff"
      | "Insurance Officer"
      | "Payment Administrator"
      | "System Administrator"
  ) =>
    resolveEffectivePermissions({ role, roles: [role] }).filter((permission) =>
      operationsPermissions.includes(permission)
    );

  it("grants Insurance Staff the locked customer, vehicle, policy, and premium permissions", () => {
    expect(operationsGrantsFor("Insurance Staff")).toEqual([
      "customer:view",
      "customer:create",
      "customer:edit",
      "customer:verify",
      "vehicle:view",
      "vehicle:create",
      "vehicle:edit",
      "policy:view",
      "policy:create",
      "policy:edit",
      "premium:view",
    ]);
  });

  it("grants Insurance Officer all Staff permissions plus officer operations", () => {
    expect(operationsGrantsFor("Insurance Officer")).toEqual(
      operationsPermissions
    );
  });

  it("limits Payment Administrator operations access to viewing and recording premiums", () => {
    expect(operationsGrantsFor("Payment Administrator")).toEqual([
      "customer:view",
      "policy:view",
      "premium:view",
      "premium:record-payment",
    ]);
  });

  it("grants System Administrator the union of all operations permissions", () => {
    expect(operationsGrantsFor("System Administrator")).toEqual(
      operationsPermissions
    );
  });

  it("merges role permissions without duplicates", () => {
    const perms = resolveEffectivePermissions({
      role: "Garage Manager",
      roles: ["Garage Manager"],
      customPermissions: ["report:view"],
    });
    expect(perms).toContain("repair:manage");
    expect(perms).toContain("report:view");
    expect(new Set(perms).size).toBe(perms.length);
  });

  it("does not grant admin perms to Vehicle Owner", () => {
    const perms = resolveEffectivePermissions({
      role: "Vehicle Owner",
      roles: ["Vehicle Owner"],
    });
    expect(perms).not.toContain("user:manage");
    expect(perms).not.toContain("role:manage");
  });
});

describe("isValidEmail", () => {
  it("accepts valid and rejects invalid", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("bad")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("canAccessProtectedApp", () => {
  it("blocks suspended", () => {
    const r = canAccessProtectedApp({
      status: "Suspended",
      emailVerified: true,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/login");
  });

  it("sends unverified to verify-otp", () => {
    const r = canAccessProtectedApp({
      status: "Pending",
      emailVerified: false,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/verify-otp");
  });

  it("allows phone-verified active accounts", () => {
    expect(
      canAccessProtectedApp({
        status: "Active",
        emailVerified: false,
        phoneVerified: true,
      }).ok
    ).toBe(true);
  });

  it("sends pending verified to account-pending", () => {
    const r = canAccessProtectedApp({
      status: "Pending",
      emailVerified: true,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/account-pending");
  });

  it("allows active verified", () => {
    expect(
      canAccessProtectedApp({ status: "Active", emailVerified: true }).ok
    ).toBe(true);
  });
});

describe("Ethiopian +251 phone normalization", () => {
  it.each([
    ["+251911223344", "+251911223344"],
    ["+251 911 223 344", "+251911223344"],
    ["0911223344", "+251911223344"],
    ["0711-223-344", "+251711223344"],
    ["251911223344", "+251911223344"],
    ["00251711223344", "+251711223344"],
    ["+2510911223344", "+251911223344"],
    ["911223344", "+251911223344"],
  ])("normalizes %s to %s", (input, expected) => {
    expect(normalizeEthiopianPhone(input)).toBe(expected);
    expect(isValidEthiopianPhone(input)).toBe(true);
  });

  it.each(["+1 555 0100", "0811223344", "12345", "abc", ""])(
    "rejects invalid Ethiopian phone %s",
    (input) => {
      expect(normalizeEthiopianPhone(input)).toBeNull();
      expect(isValidEthiopianPhone(input)).toBe(false);
    }
  );

  it("identifies phone vs email auth identifiers", () => {
    expect(normalizeAuthIdentifier("0911 223 344")).toEqual({
      kind: "phone",
      value: "+251911223344",
    });
    expect(normalizeAuthIdentifier(" Staff@AcciSure.com ")).toEqual({
      kind: "email",
      value: "staff@accisure.com",
    });
    expect(normalizeAuthIdentifier("not-an-id")).toBeNull();
  });
});

describe("Staff TOTP helpers", () => {
  it("distinguishes staff accounts from Vehicle Owner accounts", () => {
    expect(
      isStaffAccount({ role: "Vehicle Owner", roles: ["Vehicle Owner"] })
    ).toBe(false);
    expect(
      isStaffAccount({ role: "Insurance Officer", roles: ["Insurance Officer"] })
    ).toBe(true);
  });

  it("generates and verifies RFC 6238 TOTP codes and URIs", () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, "000000", now)).toBe(
      code === "000000"
    );
    expect(buildTotpUri(secret, "admin@accisure.com")).toContain(
      `otpauth://totp/AcciSure%3Aadmin%40accisure.com?secret=${secret}`
    );
  });
});
