import { describe, expect, it } from "vitest";
import {
  canAccessProtectedApp,
  customerRegistrationRole,
  isValidEmail,
  normalizePermission,
  resolveEffectivePermissions,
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

  it("sends unverified to verify-email", () => {
    const r = canAccessProtectedApp({
      status: "Pending",
      emailVerified: false,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/verify-email");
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
