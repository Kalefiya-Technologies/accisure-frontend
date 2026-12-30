import { describe, expect, it } from "vitest";
import {
  buildTotpUri,
  canAccessProtectedApp,
  customerRegistrationRole,
  generateTotpCode,
  generateTotpSecret,
  applicantRoleChangeAllowed,
  homePathForRoles,
  loginEntryForRoles,
  migrateLegacyPlatformRole,
  isStaffAccount,
  isValidEmail,
  isValidEthiopianPhone,
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
  normalizePhoneNumber,
  normalizePermission,
  resolveEffectivePermissions,
  verifyTotpCode,
} from "./auth-core";

describe("customerRegistrationRole", () => {
  it("only assigns Vehicle Owner to public registrations", () => {
    expect(customerRegistrationRole()).toBe("Vehicle Owner");
  });
});

describe("homePathForRoles", () => {
  it("sends specialist staff to their working module", () => {
    expect(homePathForRoles(["Traffic Police"])).toBe("/police");
    expect(homePathForRoles(["Surveyor"])).toBe("/operations/assessments");
    expect(homePathForRoles(["Claims Fraud Investigator"])).toBe(
      "/operations/investigations"
    );
    expect(homePathForRoles(["Garage Manager"])).toBe("/garage");
    expect(homePathForRoles(["Platform Administrator"])).toBe("/platform");
    expect(homePathForRoles(["System Administrator"])).toBe("/platform");
    expect(homePathForRoles(["Insurer Applicant"])).toBe("/insurer-application");
    expect(homePathForRoles(["Insurance Officer"])).toBe("/dashboard");
  });

  it("sends company management to the company dashboard", () => {
    expect(homePathForRoles(["Management"])).toBe("/dashboard");
  });
});

describe("migrateLegacyPlatformRole", () => {
  it("renames legacy specialist roles", () => {
    expect(migrateLegacyPlatformRole("Damage Assessor")).toBe("Surveyor");
    expect(migrateLegacyPlatformRole("Surveyor")).toBe("Surveyor");
    expect(migrateLegacyPlatformRole("Fraud Investigator")).toBe(
      "Claims Fraud Investigator"
    );
  });
});

describe("login entry", () => {
  it("keeps the platform administrator on the private entry", () => {
    expect(loginEntryForRoles(["Platform Administrator"])).toBe("platform");
    expect(loginEntryForRoles(["System Administrator"])).toBe("platform");
    expect(loginEntryForRoles(["Insurance Officer"])).toBe("public");
    expect(loginEntryForRoles(["Vehicle Owner"])).toBe("public");
    expect(loginEntryForRoles(["Insurer Applicant"])).toBe("public");
  });
});

describe("Insurer Applicant access", () => {
  it("keeps an applicant on application permissions only", () => {
    const permissions = resolveEffectivePermissions({
      role: "Insurer Applicant",
      roles: ["Insurer Applicant"],
    });

    expect(permissions).toEqual([
      "insurer-application:view",
      "insurer-application:edit",
      "profile:password",
    ]);
    expect(permissions).not.toContain("dashboard:view");
    expect(permissions).not.toContain("claim:approve");
    expect(permissions).not.toContain("user:manage");
    expect(
      isStaffAccount({ role: "Insurer Applicant", roles: ["Insurer Applicant"] })
    ).toBe(false);
  });

  it("refuses to turn an applicant account into an insurer workspace account", () => {
    expect(
      applicantRoleChangeAllowed(
        ["Insurer Applicant"],
        ["Insurer Applicant", "Insurance Officer"],
        []
      )
    ).toEqual({
      ok: false,
      error:
        "An applicant account cannot receive insurer workspace access. Approval and activation are separate steps.",
    });
    expect(
      applicantRoleChangeAllowed([], ["Insurer Applicant"], [])
    ).toEqual({
      ok: false,
      error:
        "Insurer applicant accounts are created only through insurer registration.",
    });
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
      | "Insurance Officer"
      | "Payment Administrator"
      | "System Administrator"
  ) =>
    resolveEffectivePermissions({ role, roles: [role] }).filter((permission) =>
      operationsPermissions.includes(permission)
    );

  it("grants Insurance Officer the full operations permissions", () => {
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

  it("keeps Platform Administrator out of insurer operations", () => {
    const permissions = resolveEffectivePermissions({
      role: "Platform Administrator",
      roles: ["Platform Administrator"],
      customPermissions: ["claim:approve", "customer:view", "payment:process", "report:view"],
    });
    expect(permissions).toEqual([
      "platform:view",
      "user:manage",
      "role:manage",
      "notification:view",
      "profile:password",
      "subscription:platform:view",
      "subscription:platform:manage",
      "subscription:plan:manage",
      "subscription:payment:verify",
      "subscription:report:view",
    ]);
    expect(operationsGrantsFor("Insurance Officer")).toEqual(operationsPermissions);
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
        "police:guest:view",
        "police:view",
        "police:investigate",
        "police:record-report",
      ])
    );
    expect(perms).not.toContain("accident:view");
    expect(perms).not.toContain("claim:view");
    expect(perms).not.toContain("user:manage");
    expect(perms).not.toContain("police:refer");
  });

  it("gives Traffic Police Admin station management plus investigation permissions", () => {
    const perms = resolveEffectivePermissions({
      role: "Traffic Police Admin",
      roles: ["Traffic Police Admin"],
    });
    expect(perms).toEqual(
      expect.arrayContaining([
        "police:org:view",
        "police:org:manage",
        "police:guest:view",
        "police:view",
        "police:investigate",
        "police:record-report",
      ])
    );
    expect(perms).not.toContain("claim:view");
    expect(homePathForRoles(["Traffic Police Admin"])).toBe("/police");
  });

  it("isolates Independent Assessor and Assessor Firm Admin permissions and home path", () => {
    const assessorPerms = resolveEffectivePermissions({
      role: "Independent Assessor",
      roles: ["Independent Assessor"],
    });
    expect(assessorPerms).toEqual(
      expect.arrayContaining([
        "dashboard:view",
        "assessor:view",
        "assessor:inspect",
        "assessor:submit",
      ])
    );
    expect(assessorPerms).not.toContain("assessor:org:manage");
    expect(assessorPerms).not.toContain("claim:view");
    expect(homePathForRoles(["Independent Assessor"])).toBe("/assessor");

    const adminPerms = resolveEffectivePermissions({
      role: "Assessor Firm Admin",
      roles: ["Assessor Firm Admin"],
    });
    expect(adminPerms).toEqual(
      expect.arrayContaining([
        "assessor:org:view",
        "assessor:org:manage",
        "assessor:assign",
        "assessor:inspect",
        "assessor:submit",
      ])
    );
    expect(homePathForRoles(["Assessor Firm Admin"])).toBe("/assessor");
  });

  it("lets officers refer cases and keeps admin operational-only on police records", () => {
    const officer = resolveEffectivePermissions({
      role: "Insurance Officer",
      roles: ["Insurance Officer"],
    });
    const admin = resolveEffectivePermissions({
      role: "Platform Administrator",
      roles: ["Platform Administrator"],
    });
    expect(officer).toEqual(
      expect.arrayContaining(["police:refer", "police:view"])
    );
    expect(officer).not.toContain("police:investigate");
    expect(admin).not.toContain("police:refer");
    expect(admin).not.toContain("police:view");
    expect(admin).not.toContain("claim:view");
  });

  it("grants specialized permissions to the added spec roles", () => {
    const underwriterPermissions = resolveEffectivePermissions({
      role: "Underwriter",
      roles: ["Underwriter"],
    });
    expect(underwriterPermissions).toEqual(
      expect.arrayContaining(["policy:view", "policy:activate", "premium-rule:manage"])
    );
    expect(underwriterPermissions).not.toContain("premium:view");
    expect(underwriterPermissions).not.toContain("premium:create");
    expect(underwriterPermissions).not.toContain("premium:record-payment");
    expect(
      resolveEffectivePermissions({
        role: "Settlement Approver",
        roles: ["Settlement Approver"],
      })
    ).toEqual(expect.arrayContaining(["claim:approve", "settlement:approve"]));
    expect(
      resolveEffectivePermissions({
        role: "Recovery Officer",
        roles: ["Recovery Officer"],
      })
    ).toEqual(expect.arrayContaining(["recovery:view", "recovery:manage"]));
    expect(
      resolveEffectivePermissions({
        role: "Tender Officer",
        roles: ["Tender Officer"],
      })
    ).toEqual(expect.arrayContaining(["tender:view", "tender:manage"]));
    expect(
      resolveEffectivePermissions({
        role: "Customer Service",
        roles: ["Customer Service"],
      })
    ).not.toContain("customer:edit");
    expect(
      resolveEffectivePermissions({ role: "Auditor", roles: ["Auditor"] })
    ).toEqual(expect.arrayContaining(["audit:view", "report:view"]));
    expect(
      resolveEffectivePermissions({ role: "Management", roles: ["Management"] })
    ).toEqual(expect.arrayContaining(["analytics:view", "report:view"]));
  });

  it("lets officers and management approve premium rules that underwriters draft", () => {
    const underwriter = resolveEffectivePermissions({
      role: "Underwriter",
      roles: ["Underwriter"],
    });
    expect(underwriter).toEqual(
      expect.arrayContaining(["premium-rule:manage", "premium-rule:view"])
    );
    expect(underwriter).not.toContain("premium-rule:approve");
    expect(
      resolveEffectivePermissions({
        role: "Insurance Officer",
        roles: ["Insurance Officer"],
      })
    ).toEqual(expect.arrayContaining(["premium-rule:view", "premium-rule:approve"]));
    expect(
      resolveEffectivePermissions({ role: "Management", roles: ["Management"] })
    ).toEqual(expect.arrayContaining(["premium-rule:view", "premium-rule:approve"]));
    expect(
      resolveEffectivePermissions({ role: "Auditor", roles: ["Auditor"] })
    ).not.toContain("premium-rule:view");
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
    expect(normalizeAuthIdentifier(" Officer@AcciSure.com ")).toEqual({
      kind: "email",
      value: "officer@accisure.com",
    });
    expect(normalizeAuthIdentifier("not-an-id")).toBeNull();
  });
});

describe("normalizePhoneNumber", () => {
  it("keeps Ethiopian local formats and accepts other country codes", () => {
    expect(normalizePhoneNumber("0911223344")).toBe("+251911223344");
    expect(normalizePhoneNumber("+14155552671")).toBe("+14155552671");
    expect(normalizePhoneNumber("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhoneNumber("911223344")).toBe("+251911223344");
    expect(normalizePhoneNumber("5551234")).toBeNull();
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
