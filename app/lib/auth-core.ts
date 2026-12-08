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
  "accident:view",
  "accident:create",
  "accident:edit",
  "accident:review",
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
  "repair:manage",
  "quotation:manage",
  "payment:view",
  "payment:process",
  "settlement:approve",
  "recovery:view",
  "recovery:manage",
  "tender:view",
  "tender:manage",
  "analytics:view",
  "notification:view",
  "report:view",
  "user:manage",
  "role:manage",
  "audit:view",
  "profile:password",
  "police:view",
  "police:refer",
  "police:investigate",
  "police:record-report",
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
    "accident:view",
    "accident:create",
    "accident:edit",
    "accident:review",
    "police:view",
    "police:refer",
    "claim:view",
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:review",
    "claim:approve",
    "claim:assign",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Insurance Staff": [
    "dashboard:view",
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
    "accident:view",
    "accident:create",
    "accident:edit",
    "accident:review",
    "police:view",
    "police:refer",
    "claim:view",
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:review",
    "claim:approve",
    "claim:assign",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Damage Assessor": [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "claim:evaluate",
    "assessment:view",
    "assessment:review",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Fraud Investigator": [
    "dashboard:view",
    "accident:view",
    "claim:view",
    "investigation:view",
    "investigation:manage",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Garage Manager": [
    "dashboard:view",
    "garage:view",
    "repair:manage",
    "quotation:manage",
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
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "System Administrator": [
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
    "accident:view",
    "accident:create",
    "accident:edit",
    "accident:review",
    "claim:view",
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:review",
    "claim:approve",
    "claim:assign",
    "user:manage",
    "role:manage",
    "audit:view",
    "notification:view",
    "report:view",
    "analytics:view",
    "tender:view",
    "tender:manage",
    "recovery:view",
    "recovery:manage",
    "premium-rule:manage",
    "assessment:view",
    "assessment:review",
    "investigation:view",
    "investigation:manage",
    "garage:view",
    "repair:manage",
    "quotation:manage",
    "payment:view",
    "payment:process",
    "settlement:approve",
    "profile:password",
    "police:view",
    "police:refer",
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
    "premium:view",
    "premium:create",
    "premium-rule:manage",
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
    "settlement:approve",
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
    "analytics:view",
    "notification:view",
    "profile:password",
  ],
  "Traffic Police": [
    "dashboard:view",
    "accident:view",
    "police:view",
    "police:investigate",
    "police:record-report",
    "notification:view",
    "profile:password",
  ],
};

/** Role-specific landing path after a successful sign-in. */
export function homePathForRoles(roles: UserRole[]): string {
  if (roles.includes("Traffic Police")) return "/police";
  if (roles.includes("Damage Assessor")) return "/operations/assessments";
  if (roles.includes("Fraud Investigator")) return "/operations/investigations";
  if (roles.includes("Garage Manager")) return "/repairs";
  if (roles.includes("Payment Administrator")) return "/operations/finance";
  if (roles.includes("Recovery Officer")) return "/operations/recovery";
  if (roles.includes("Tender Officer")) return "/tenders";
  if (roles.includes("Settlement Approver")) return "/operations/settlements";
  if (roles.includes("Underwriter")) return "/operations/premium-rules";
  if (roles.includes("Auditor")) return "/operations/audit";
  if (roles.includes("Management")) return "/operations/analytics";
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
  return Array.from(merged);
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

export function isStaffRole(role: UserRole): boolean {
  return role !== "Vehicle Owner";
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
