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

  it("gives Traffic Police investigation access without insurer operations", () => {
    const perms = resolveEffectivePermissions({
      role: "Traffic Police",
      roles: ["Traffic Police"],
    });
    expect(perms).toEqual(
      expect.arrayContaining([
        "dashboard:view",
        "accident:view",
        "police:view",
        "police:investigate",
        "police:record-report",
      ])
    );
    expect(perms).not.toContain("claim:view");
    expect(perms).not.toContain("user:manage");
    expect(perms).not.toContain("police:refer");
  });

  it("lets officers refer cases and keeps admin operational-only on police records", () => {
    const officer = resolveEffectivePermissions({
      role: "Insurance Officer",
      roles: ["Insurance Officer"],
    });
    const admin = resolveEffectivePermissions({
      role: "System Administrator",
      roles: ["System Administrator"],
    });
    expect(officer).toEqual(
      expect.arrayContaining(["police:refer", "police:view"])
    );
    expect(officer).not.toContain("police:investigate");
    expect(admin).toEqual(
      expect.arrayContaining(["police:refer", "police:view"])
    );
    expect(admin).not.toContain("police:record-report");
    expect(admin).not.toContain("police:investigate");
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
