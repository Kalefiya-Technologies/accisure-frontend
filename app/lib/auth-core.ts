import type {
  Permission,
  UserAccount,
  UserRole,
} from "./auth-types";

export type {
  AccountStatus,
  AuthAccountState,
  LoginAttemptState,
  OtpChallenge,
  OtpChallengeStatus,
  OtpPurpose,
  Permission,
  UserAccount,
  UserRole,
} from "./auth-types";

export const MAX_FAILED_AUTH_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MINUTES = 15;
export const LOCKOUT_DURATION_MS = LOCKOUT_DURATION_MINUTES * 60 * 1000;
export const OTP_EXPIRY_SECONDS = 300;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_RESENDS = 5;

const PERMISSION_ALIASES: Record<string, Permission> = {
  "view:dashboard": "dashboard:view",
  "view:claims": "claim:view",
  "create:claim": "claim:create",
  "review:claims": "claim:review",
  "manage:repairs": "repair:manage",
  "manage:users": "user:manage",
  "change:password": "profile:password",
};

export const ALL_GRANULAR_PERMISSIONS: Permission[] = [
  "dashboard:view",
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
  "premium-rule:manage",
  "premium-rule:view",
  "premium-rule:approve",
  "accident:view",
  "accident:create",
  "accident:edit",
  "accident:review",
  "accident-category:manage",
  "claim:view",
  "claim:create",
  "claim:edit",
  "claim:evaluate",
  "claim:review",
  "claim:approve",
  "claim:assign",
  "assessment:view",
  "assessment:review",
  "investigation:view",
  "investigation:manage",
  "garage:view",
  "garage:manage",
  "garage:users:manage",
  "garage:partnership:apply",
  "garage:invoice:manage",
  "repair:manage",
  "quotation:manage",
  "payment:view",
  "payment:process",
  "settlement:view",
  "settlement:create",
  "settlement:edit",
  "settlement:approve",
  "settlement:reverse",
  "recovery:view",
  "recovery:manage",
  "recovery:create",
  "recovery:notice",
  "recovery:collect",
  "recovery:write_off",
  "recovery:close",
  "tender:view",
  "tender:manage",
  "tender:create",
  "tender:bid",
  "analytics:view",
  "notification:view",
  "report:view",
  "user:manage",
  "role:manage",
  "audit:view",
  "profile:password",
  "platform:view",
  "insurer-application:view",
  "insurer-application:edit",
  "police:org:view",
  "police:org:manage",
  "police:guest:view",
  "police:view",
  "police:refer",
  "police:investigate",
  "police:record-report",
  "assessor:org:view",
  "assessor:org:manage",
  "assessor:view",
  "assessor:assign",
  "assessor:inspect",
  "assessor:submit",
  "assessor:instruct",
  "subscription:company:view",
  "subscription:company:manage",
  "subscription:platform:view",
  "subscription:platform:manage",
  "subscription:plan:manage",
  "subscription:payment:verify",
  "subscription:report:view",
  "rsifs:refer",
  "rsifs:org:view",
  "rsifs:org:manage",
  "rsifs:users:view",
  "rsifs:users:manage",
  "rsifs:referral:view",
  "rsifs:referral:review",
  "rsifs:claim:register",
  "rsifs:victim:manage",
  "rsifs:document:view",
  "rsifs:document:upload",
  "rsifs:eligibility:review",
  "rsifs:assessment:view",
  "rsifs:assessment:write",
  "rsifs:assessment:submit",
  "rsifs:committee:decide",
  "rsifs:formula:view",
  "rsifs:formula:draft",
  "rsifs:formula:approve",
  "rsifs:payment:view",
  "rsifs:payment:record",
  "rsifs:report:view",
  "rsifs:audit:view",
  "platform.rsifs.read",
  "platform.rsifs.write",
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  "Vehicle Owner": [
    "dashboard:view",
    "policy:view",
    "accident:view",
    "claim:view",
    "notification:view",
    "profile:password",
  ],
  "Insurer Applicant": [
    "insurer-application:view",
    "insurer-application:edit",
    "profile:password",
  ],
  "Insurance Officer": [
    "dashboard:view",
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
    "premium-rule:view",
    "premium-rule:approve",
    "accident:view",
    "accident:create",
    "accident:edit",
    "accident:review",
    "police:view",
    "police:refer",
    "rsifs:refer",
    "assessor:view",
    "assessor:instruct",
    "claim:view",
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:review",
    "claim:approve",
    "claim:assign",
    "assessment:view",
    "investigation:view",
    "investigation:manage",
    "repair:manage",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  Surveyor: [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "claim:evaluate",
    "assessor:view",
    "assessor:instruct",
    "assessment:view",
    "assessment:review",
    "notification:view",
    "profile:password",
  ],
  "Claims Fraud Investigator": [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "assessor:view",
    "assessor:instruct",
    "investigation:view",
    "investigation:manage",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Garage Manager": [
    "dashboard:view",
    "garage:view",
    "garage:users:manage",
    "garage:partnership:apply",
    "repair:manage",
    "quotation:manage",
    "garage:invoice:manage",
    "notification:view",
    "profile:password",
  ],
  "Garage Tender Officer": [
    "dashboard:view",
    "garage:view",
    "quotation:manage",
    "notification:view",
    "profile:password",
  ],
  "Garage Operations Officer": [
    "dashboard:view",
    "garage:view",
    "repair:manage",
    "notification:view",
    "profile:password",
  ],
  "Garage Finance Officer": [
    "dashboard:view",
    "garage:view",
    "garage:invoice:manage",
    "notification:view",
    "profile:password",
  ],
  "Salvage Buyer": [
    "dashboard:view",
    "tender:view",
    "tender:bid",
    "notification:view",
    "profile:password",
  ],
  "Payment Administrator": [
    "dashboard:view",
    "customer:view",
    "policy:view",
    "premium:view",
    "premium:record-payment",
    "payment:view",
    "payment:process",
    "settlement:view",
    "settlement:create",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Platform Administrator": [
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
    "platform.rsifs.read",
    "platform.rsifs.write",
  ],
  "System Administrator": [
    "platform:view",
    "user:manage",
    "role:manage",
    "notification:view",
    "profile:password",
    "subscription:platform:view",
    "subscription:platform:manage",
    "platform.rsifs.read",
    "platform.rsifs.write",
    "subscription:plan:manage",
    "subscription:payment:verify",
    "subscription:report:view",
  ],
  Underwriter: [
    "dashboard:view",
    "customer:view",
    "vehicle:view",
    "policy:view",
    "policy:create",
    "policy:edit",
    "policy:activate",
    "policy:cancel",
    "premium-rule:manage",
    "premium-rule:view",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Settlement Approver": [
    "dashboard:view",
    "claim:view",
    "claim:review",
    "claim:approve",
    "assessment:view",
    "investigation:view",
    "payment:view",
    "settlement:view",
    "settlement:approve",
    "settlement:reverse",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Recovery Officer": [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "recovery:view",
    "recovery:manage",
    "recovery:create",
    "recovery:notice",
    "recovery:collect",
    "recovery:close",
    "payment:view",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Tender Officer": [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "assessment:view",
    "garage:view",
    "tender:view",
    "tender:manage",
    "tender:create",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Customer Service": [
    "dashboard:view",
    "customer:view",
    "vehicle:view",
    "policy:view",
    "accident:view",
    "accident:create",
    "accident:edit",
    "claim:view",
    "claim:create",
    "rsifs:refer",
    "notification:view",
    "profile:password",
  ],
  Auditor: [
    "dashboard:view",
    "customer:view",
    "vehicle:view",
    "policy:view",
    "premium:view",
    "accident:view",
    "claim:view",
    "assessment:view",
    "investigation:view",
    "garage:view",
    "payment:view",
    "recovery:view",
    "tender:view",
    "audit:view",
    "report:view",
    "notification:view",
    "profile:password",
  ],
  Management: [
    "dashboard:view",
    "customer:view",
    "vehicle:view",
    "policy:view",
    "premium:view",
    "premium-rule:view",
    "premium-rule:approve",
    "accident:view",
    "rsifs:refer",
    "claim:view",
    "assessment:view",
    "investigation:view",
    "garage:view",
    "payment:view",
    "recovery:view",
    "tender:view",
    "audit:view",
    "report:view",
    "analytics:view",
    "notification:view",
    "profile:password",
    "subscription:company:view",
    "subscription:company:manage",
  ],
  "Traffic Police Admin": [
    "dashboard:view",
    "police:org:view",
    "police:org:manage",
    "police:guest:view",
    "police:view",
    "police:investigate",
    "police:record-report",
    "notification:view",
    "profile:password",
  ],
  "Traffic Police": [
    "dashboard:view",
    "police:guest:view",
    "police:view",
    "police:refer",
    "police:investigate",
    "police:record-report",
    "notification:view",
    "profile:password",
  ],
  "Accident Investigator": [
    "dashboard:view",
    "police:view",
    "police:investigate",
    "police:record-report",
    "notification:view",
    "profile:password",
  ],
  "Assessor Firm Admin": [
    "dashboard:view",
    "assessor:org:view",
    "assessor:org:manage",
    "assessor:view",
    "assessor:assign",
    "assessor:inspect",
    "assessor:submit",
    "notification:view",
    "profile:password",
  ],
  "Independent Assessor": [
    "dashboard:view",
    "assessor:view",
    "assessor:inspect",
    "assessor:submit",
    "notification:view",
    "profile:password",
  ],
  "RSIFS Administrator": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:org:view",
    "rsifs:org:manage",
    "rsifs:users:view",
    "rsifs:users:manage",
    "rsifs:referral:view",
    "rsifs:referral:review",
    "rsifs:claim:register",
    "rsifs:victim:manage",
    "rsifs:document:view",
    "rsifs:document:upload",
    "rsifs:eligibility:review",
    "rsifs:formula:view",
    "rsifs:formula:draft",
    "rsifs:report:view",
    "rsifs:audit:view",
  ],
  "RSIFS Claims Officer": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:referral:view",
    "rsifs:referral:review",
    "rsifs:claim:register",
    "rsifs:victim:manage",
    "rsifs:document:view",
    "rsifs:document:upload",
    "rsifs:eligibility:review",
    "rsifs:report:view",
  ],
  "RSIFS Assessor": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:referral:view",
    "rsifs:document:view",
    "rsifs:victim:manage",
    "rsifs:assessment:view",
    "rsifs:assessment:write",
    "rsifs:assessment:submit",
    "rsifs:report:view",
  ],
  "RSIFS Committee Approver": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:referral:view",
    "rsifs:document:view",
    "rsifs:assessment:view",
    "rsifs:committee:decide",
    "rsifs:formula:view",
    "rsifs:formula:approve",
    "rsifs:report:view",
  ],
  "RSIFS Payment Officer": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:referral:view",
    "rsifs:document:view",
    "rsifs:payment:view",
    "rsifs:payment:record",
    "rsifs:report:view",
  ],
  "RSIFS Auditor": [
    "dashboard:view",
    "notification:view",
    "profile:password",
    "rsifs:referral:view",
    "rsifs:document:view",
    "rsifs:assessment:view",
    "rsifs:formula:view",
    "rsifs:payment:view",
    "rsifs:report:view",
    "rsifs:audit:view",
  ],
};

/** Role-specific landing path after a successful sign-in. */
export function homePathForRoles(roles: UserRole[]): string {
  if (roles.includes("Accident Investigator") && !roles.includes("Traffic Police") && !roles.includes("Traffic Police Admin")) {
    return "/police/investigator";
  }
  if (roles.includes("Traffic Police") || roles.includes("Traffic Police Admin")) return "/police";
  if (roles.includes("Assessor Firm Admin") || roles.includes("Independent Assessor")) return "/assessor";
  if (roles.includes("Surveyor")) return "/operations/assessments";
  if (roles.includes("Claims Fraud Investigator"))
    return "/operations/investigations";
  if (
    roles.includes("Garage Manager") ||
    roles.includes("Garage Tender Officer") ||
    roles.includes("Garage Operations Officer") ||
    roles.includes("Garage Finance Officer")
  ) {
    return "/garage";
  }
  if (
    roles.includes("RSIFS Administrator") ||
    roles.includes("RSIFS Claims Officer") ||
    roles.includes("RSIFS Assessor") ||
    roles.includes("RSIFS Committee Approver") ||
    roles.includes("RSIFS Payment Officer") ||
    roles.includes("RSIFS Auditor")
  ) {
    return "/rsifs";
  }
  if (roles.includes("Salvage Buyer")) return "/buyer";
  if (roles.includes("Payment Administrator")) return "/operations/finance";
  if (roles.includes("Recovery Officer")) return "/operations/recovery";
  if (roles.includes("Tender Officer")) return "/tenders";
  if (roles.includes("Settlement Approver")) return "/operations/settlements";
  if (roles.includes("Underwriter")) return "/operations/premium-rules";
  if (roles.includes("Auditor")) return "/operations/audit";
  if (roles.includes("Management")) return "/dashboard";
  if (
    (roles.includes("Platform Administrator") || roles.includes("System Administrator")) &&
    !roles.some(isInsurerWorkspaceRole)
  ) {
    return "/platform";
  }
  if (roles.includes("Insurer Applicant") && !roles.some(isStaffRole)) {
    return "/insurer-application";
  }
  return "/dashboard";
}

export function normalizePermission(permission: Permission): Permission {
  return PERMISSION_ALIASES[permission] ?? permission;
}

export function resolveEffectivePermissions(
  account: Pick<UserAccount, "role" | "roles" | "customPermissions">
): Permission[] {
  const assignedRoles =
    account.roles && account.roles.length > 0 ? account.roles : [account.role];
  const merged = new Set<Permission>();

  for (const role of assignedRoles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      merged.add(normalizePermission(permission));
    }
  }
  for (const customPermission of account.customPermissions ?? []) {
    merged.add(normalizePermission(customPermission));
  }
  const assigned = account.roles && account.roles.length > 0 ? account.roles : [account.role];
  if (assigned.length > 0 && assigned.every(isPlatformRole)) {
    const allowed = new Set<Permission>(PLATFORM_ADMIN_PERMISSIONS);
    return Array.from(merged).filter((permission) => allowed.has(permission));
  }
  return Array.from(merged);
}

export const PLATFORM_ADMIN_ROLE = "Platform Administrator" as const;

export const PLATFORM_ADMIN_PERMISSIONS: Permission[] = [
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
];

const INSURER_WORKSPACE_ROLES = new Set<UserRole>([
  "Insurance Officer",
  "Underwriter",
  "Surveyor",
  "Claims Fraud Investigator",
  "Settlement Approver",
  "Garage Manager",
  "Payment Administrator",
  "Recovery Officer",
  "Tender Officer",
  "Customer Service",
  "Auditor",
  "Management",
]);

export function isInsurerWorkspaceRole(role: UserRole): boolean {
  return INSURER_WORKSPACE_ROLES.has(role);
}

export function isPlatformRole(role: UserRole): boolean {
  return role === "Platform Administrator" || role === "System Administrator";
}

export function loginEntryForRoles(roles: UserRole[]): "platform" | "public" {
  const migrated = roles.map(migrateLegacyPlatformRole);
  if (
    migrated.includes("Platform Administrator") &&
    !migrated.some(isInsurerWorkspaceRole)
  ) {
    return "platform";
  }
  return "public";
}

export function migrateLegacyPlatformRole(role: UserRole | string): UserRole {
  if (role === "System Administrator") return "Platform Administrator";
  if (role === "Damage Assessor") return "Surveyor";
  if (role === "Fraud Investigator") return "Claims Fraud Investigator";
  return role as UserRole;
}

export function platformAccessChangeAllowed(
  nextRoles: UserRole[],
  nextCustomPermissions: Permission[]
): { ok: true } | { ok: false; error: string } {
  const roles = nextRoles.map(migrateLegacyPlatformRole);
  if (!roles.includes("Platform Administrator")) return { ok: true };
  if (roles.some((role) => role !== "Platform Administrator")) {
    return {
      ok: false,
      error: "A Platform Administrator cannot receive insurer workspace access.",
    };
  }
  const allowed = new Set<Permission>(PLATFORM_ADMIN_PERMISSIONS);
  if (nextCustomPermissions.some((permission) => !allowed.has(normalizePermission(permission)))) {
    return {
      ok: false,
      error: "A Platform Administrator cannot receive insurer operational permissions.",
    };
  }
  return { ok: true };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Normalizes Ethiopian mobile phone numbers into canonical +251[79]XXXXXXXX format. */
export function normalizeEthiopianPhone(raw: string): string | null {
  const compact = raw.trim().replace(/[\s\-().]/g, "");
  if (!compact || !/^\+?\d+$/.test(compact)) return null;

  let digits = compact.startsWith("+") ? compact.slice(1) : compact;
  if (digits.startsWith("00251")) {
    digits = digits.slice(2);
  }

  if (digits.startsWith("251")) {
    let subscriber = digits.slice(3);
    if (subscriber.startsWith("0") && subscriber.length === 10) {
      subscriber = subscriber.slice(1);
    }
    return /^[79]\d{8}$/.test(subscriber) ? `+251${subscriber}` : null;
  }

  if (/^0[79]\d{8}$/.test(digits)) {
    return `+251${digits.slice(1)}`;
  }

  if (/^[79]\d{8}$/.test(digits)) {
    return `+251${digits}`;
  }

  return null;
}

export function isValidEthiopianPhone(raw: string): boolean {
  return normalizeEthiopianPhone(raw) !== null;
}

/**
 * Normalizes phone numbers to E.164 when possible.
 * Ethiopian local formats still resolve via normalizeEthiopianPhone;
 * other numbers must already include an international country code.
 */
export function normalizePhoneNumber(raw: string): string | null {
  const ethiopian = normalizeEthiopianPhone(raw);
  if (ethiopian) return ethiopian;

  const compact = raw.trim().replace(/[\s\-().]/g, "");
  if (!compact) return null;

  let digits = compact;
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (!digits.startsWith("+")) return null;
  if (!/^\+[1-9]\d{7,14}$/.test(digits)) return null;
  return digits;
}

export function isValidPhoneNumber(raw: string): boolean {
  return normalizePhoneNumber(raw) !== null;
}

export function normalizeAuthIdentifier(
  raw: string
): { kind: "phone" | "email"; value: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (isValidEmail(trimmed)) {
    return { kind: "email", value: trimmed.toLowerCase() };
  }
  const normalizedPhone = normalizeEthiopianPhone(trimmed);
  if (normalizedPhone) {
    return { kind: "phone", value: normalizedPhone };
  }
  return null;
}

const NON_STAFF_ROLES = new Set<UserRole>(["Vehicle Owner", "Insurer Applicant"]);

export function isStaffRole(role: UserRole): boolean {
  return !NON_STAFF_ROLES.has(role);
}

export function applicantRoleChangeAllowed(
  currentRoles: UserRole[],
  nextRoles: UserRole[],
  nextCustomPermissions: Permission[]
): { ok: true } | { ok: false; error: string } {
  const nextHasApplicant = nextRoles.includes("Insurer Applicant");
  const currentHasApplicant = currentRoles.includes("Insurer Applicant");
  if (!nextHasApplicant && !currentHasApplicant) return { ok: true };
  if (!currentHasApplicant && nextHasApplicant) {
    return {
      ok: false,
      error: "Insurer applicant accounts are created only through insurer registration.",
    };
  }
  if (nextRoles.some((role) => role !== "Insurer Applicant")) {
    return {
      ok: false,
      error:
        "An applicant account cannot receive insurer workspace access. Approval and activation are separate steps.",
    };
  }
  const allowed = new Set<Permission>(ROLE_PERMISSIONS["Insurer Applicant"]);
  if (nextCustomPermissions.some((permission) => !allowed.has(normalizePermission(permission)))) {
    return {
      ok: false,
      error: "An applicant account cannot receive insurer workspace permissions.",
    };
  }
  return { ok: true };
}

export function isStaffAccount(
  account: Pick<UserAccount, "role" | "roles">
): boolean {
  const assigned =
    account.roles && account.roles.length > 0 ? account.roles : [account.role];
  return assigned.some(isStaffRole);
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(secret: string): Uint8Array {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

function sha1(message: Uint8Array): Uint8Array {
  const msgLen = message.length;
  const bitLen = msgLen * 8;
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[msgLen] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  const rotl = (n: number, s: number) => ((n << s) | (n >>> (32 - s))) >>> 0;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i += 1) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i += 1) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

function hmacSha1(keyBytes: Uint8Array, data: Uint8Array): Uint8Array {
  const blockSize = 64;
  const key = keyBytes.length > blockSize ? sha1(keyBytes) : keyBytes;
  const oPad = new Uint8Array(blockSize);
  const iPad = new Uint8Array(blockSize);
  oPad.fill(0x5c);
  iPad.fill(0x36);

  for (let i = 0; i < key.length; i += 1) {
    oPad[i] ^= key[i];
    iPad[i] ^= key[i];
  }

  const innerInput = new Uint8Array(blockSize + data.length);
  innerInput.set(iPad);
  innerInput.set(data, blockSize);
  const innerHash = sha1(innerInput);

  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(oPad);
  outerInput.set(innerHash, blockSize);
  return sha1(outerInput);
}

export function generateTotpSecret(length = 16): string {
  let secret = "";
  for (let i = 0; i < length; i += 1) {
    secret += BASE32_ALPHABET[Math.floor(Math.random() * BASE32_ALPHABET.length)];
  }
  return secret;
}

export function generateTotpCode(
  secret: string,
  timestampMs: number = Date.now(),
  stepSeconds = 30
): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const msg = new Uint8Array(8);
  const view = new DataView(msg.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const hmac = hmacSha1(decodeBase32(secret), msg);
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(
  secret: string,
  code: string,
  timestampMs: number = Date.now(),
  windowSteps = 1
): boolean {
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean) || !secret.trim()) return false;
  for (let offset = -windowSteps; offset <= windowSteps; offset += 1) {
    if (generateTotpCode(secret, timestampMs + offset * 30_000) === clean) {
      return true;
    }
  }
  return false;
}

export function buildTotpUri(
  secret: string,
  accountLabel: string,
  issuer = "AcciSure"
): string {
  const label = encodeURIComponent(`${issuer}:${accountLabel}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
}

export function customerRegistrationRole(): "Vehicle Owner" {
  return "Vehicle Owner";
}

export function canAccessProtectedApp(account: {
  status: "Active" | "Pending" | "Suspended";
  emailVerified: boolean;
  phoneVerified?: boolean;
}): { ok: boolean; redirectTo?: string; error?: string } {
  if (account.status === "Suspended") {
    return {
      ok: false,
      redirectTo: "/login",
      error:
        "This account has been suspended and cannot access the application.",
    };
  }
  if (!account.emailVerified && !account.phoneVerified) {
    return { ok: false, redirectTo: "/verify-otp" };
  }
  if (account.status === "Pending") {
    return { ok: false, redirectTo: "/account-pending" };
  }
  return { ok: true };
}
