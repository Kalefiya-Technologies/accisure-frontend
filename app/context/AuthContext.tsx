"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { syncSessionTenant } from "@/app/lib/insurer-scope";
import {
  buildTotpUri,
  applicantRoleChangeAllowed,
  canAccessProtectedApp,
  customerRegistrationRole,
  isInsurerWorkspaceRole,
  migrateLegacyPlatformRole,
  PLATFORM_ADMIN_PERMISSIONS,
  platformAccessChangeAllowed,
  generateTotpSecret,
  homePathForRoles,
  isStaffAccount,
  isValidEmail,
  LOCKOUT_DURATION_MINUTES,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_AUTH_ATTEMPTS,
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
  normalizePhoneNumber,
  normalizePermission,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_RESENDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  resolveEffectivePermissions,
  verifyTotpCode,
} from "@/app/lib/auth-core";
import type {
  AccountStatus,
  AuthAccountState,
  LoginAttemptState,
  OtpChallenge,
  OtpChallengeStatus,
  OtpPurpose,
  Permission,
  UserAccount,
  UserRole,
} from "@/app/lib/auth-types";

export {
  ALL_GRANULAR_PERMISSIONS,
  normalizePermission,
  resolveEffectivePermissions,
  ROLE_PERMISSIONS,
} from "@/app/lib/auth-core";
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
} from "@/app/lib/auth-types";

export interface RegistrationPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  companyLegalName?: string;
}

export interface AdminCreateAccountPayload extends RegistrationPayload {
  role: UserRole;
  roles?: UserRole[];
  customPermissions?: Permission[];
  insurerId?: string;
}

export interface AcceptInvitedAccountPayload extends RegistrationPayload {
  role: UserRole;
  insurerId?: string;
}

export interface OtpChallengeSummary {
  identifier: string;
  purpose: OtpPurpose;
  status: OtpChallengeStatus;
  expiresAt: string;
  resendAvailableAt: string;
  retryAfterSeconds?: number;
  remainingResends: number;
  code?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirectTo?: string;
  info?: string;
  recoveryCode?: string;
  accountState?: AuthAccountState;
  lockDurationMinutes?: number;
  lockedUntil?: string;
  remainingLockSeconds?: number;
  remainingAttempts?: number;
  requiresTotp?: boolean;
  otpChallenge?: OtpChallengeSummary;
}

export interface TotpSetupResult {
  ok: boolean;
  secret?: string;
  otpAuthUri?: string;
  error?: string;
}

interface AuthContextValue {
  accounts: UserAccount[];
  currentUser: UserAccount | null;
  effectivePermissions: Permission[];
  pendingEmail: string | null;
  pendingIdentifier: string | null;
  pendingAuthPurpose: OtpPurpose | null;
  pendingTotpIdentifier: string | null;
  rememberedEmail: string | null;
  isHydrated: boolean;
  hasPermission: (permission: Permission) => boolean;
  findVehicleOwnerByEmail: (email: string) => {
    id: string;
    email: string;
  } | null;
  login: (identifier: string, password: string, rememberMe?: boolean) => AuthActionResult;
  requestOtp: (identifier: string, purpose?: OtpPurpose) => AuthActionResult;
  verifyOtp: (
    identifier: string,
    code: string,
    purpose?: OtpPurpose,
    rememberMe?: boolean
  ) => AuthActionResult;
  resendOtp: (identifier: string, purpose?: OtpPurpose) => AuthActionResult;
  verifyTotpLogin: (
    identifier: string,
    code: string,
    rememberMe?: boolean
  ) => AuthActionResult;
  cancelTotpLogin: () => void;
  beginTotpSetup: () => TotpSetupResult;
  enableTotp: (secret: string, code: string) => AuthActionResult;
  disableTotp: (currentPassword: string) => AuthActionResult;
  getOtpChallenge: (
    identifier: string,
    purpose?: OtpPurpose
  ) => OtpChallengeSummary | null;
  getLockoutStatus: (
    identifier: string
  ) => { locked: boolean; lockedUntil: string | null; remainingSeconds: number };
  registerCustomer: (payload: RegistrationPayload) => AuthActionResult;
  registerInsurerApplicant: (payload: RegistrationPayload) => AuthActionResult;
  createAccountByAdmin: (payload: AdminCreateAccountPayload) => AuthActionResult;
  acceptInvitedAccount: (
    payload: AcceptInvitedAccountPayload
  ) => AuthActionResult & { accountId?: string };
  updateAccountAccess: (
    accountId: string,
    roles: UserRole[],
    customPermissions: Permission[],
    insurerId?: string
  ) => AuthActionResult;
  verifyEmail: (identifier: string, code: string) => AuthActionResult;
  resendVerification: (identifier: string) => AuthActionResult;
  requestPasswordReset: (identifier: string) => AuthActionResult;
  resetPassword: (identifier: string, code: string, newPassword: string) => AuthActionResult;
  changePassword: (currentPassword: string, newPassword: string) => AuthActionResult;
  updateAccountStatus: (accountId: string, status: AccountStatus) => AuthActionResult;
  logout: () => void;
}

interface AuthStoreState {
  accounts: UserAccount[];
  currentUserId: string | null;
  pendingEmail: string | null;
  pendingIdentifier: string | null;
  pendingAuthPurpose: OtpPurpose | null;
  pendingTotpUserId: string | null;
  pendingTotpIdentifier: string | null;
  rememberedEmail: string | null;
  verificationCodes: Record<string, string>;
  recoveryRequests: Record<string, string>;
  otpChallenges: Record<string, OtpChallenge>;
  loginAttempts: Record<string, LoginAttemptState>;
}

type AccountProfile = Pick<
  UserAccount,
  "id" | "firstName" | "lastName" | "email" | "phone" | "role" | "createdAt"
>;

const STORAGE_KEY = "accisure_auth_store_v2";
const DEMO_PASSWORD = "Password123!";

function demoAccount(
  profile: AccountProfile,
  status: AccountStatus = "Active",
): UserAccount {
  return {
    ...profile,
    password: DEMO_PASSWORD,
    roles: [profile.role],
    insurerId: isInsurerWorkspaceRole(profile.role) ? "insurer-demo-001" : undefined,
    customPermissions: [],
    status,
    emailVerified: status !== "Pending",
    phoneVerified: status !== "Pending",
    isSeed: true,
  };
}

const SEED_ACCOUNTS: UserAccount[] = [
  demoAccount({
    id: "USR-1001", firstName: "Maya", lastName: "Lin",
    email: "owner@accisure.com", phone: "+251911201401",
    role: "Vehicle Owner", createdAt: "2026-10-12",
  }),
  demoAccount({
    id: "USR-1002", firstName: "Elena", lastName: "Rostova",
    email: "officer@accisure.com", phone: "+251911201402",
    role: "Insurance Officer", createdAt: "2026-09-18",
  }),
  demoAccount({
    id: "USR-1003", firstName: "Marcus", lastName: "Vance",
    email: "garage@accisure.com", phone: "+251911201403",
    role: "Garage Manager", createdAt: "2026-09-25",
  }),
  demoAccount({
    id: "USR-1004", firstName: "David", lastName: "Kerr",
    email: "admin@accisure.com", phone: "+251911201400",
    role: "Platform Administrator", createdAt: "2026-08-01",
  }),
  demoAccount({
    id: "USR-1005", firstName: "Nadia", lastName: "Chen",
    email: "assessor@accisure.com", phone: "+251911201405",
    role: "Damage Assessor", createdAt: "2026-10-03",
  }),
  demoAccount({
    id: "USR-1006", firstName: "Liam", lastName: "Grant",
    email: "investigator@accisure.com", phone: "+251911201406",
    role: "Fraud Investigator", createdAt: "2026-10-15",
  }),
  demoAccount({
    id: "USR-1007", firstName: "Priya", lastName: "Nair",
    email: "payments@accisure.com", phone: "+251911201407",
    role: "Payment Administrator", createdAt: "2026-10-20",
  }),
  demoAccount({
    id: "USR-1008", firstName: "Devon", lastName: "Brooks",
    email: "suspended@accisure.com", phone: "+251911201499",
    role: "Vehicle Owner", createdAt: "2026-11-04",
  }, "Suspended"),
  demoAccount({
    id: "USR-1009", firstName: "Sara", lastName: "Nolan",
    email: "pending@accisure.com", phone: "+251911201455",
    role: "Vehicle Owner", createdAt: "2026-11-28",
  }, "Pending"),
  demoAccount({
    id: "USR-1011", firstName: "Abel", lastName: "Tesfaye",
    email: "police@accisure.com", phone: "+1 (555) 201-4410",
    role: "Traffic Police", createdAt: "2026-10-08",
  }),
  demoAccount({
    id: "USR-1012", firstName: "Hanna", lastName: "Bekele",
    email: "underwriter@accisure.com", phone: "+1 (555) 201-4411",
    role: "Underwriter", createdAt: "2026-10-09",
  }),
  demoAccount({
    id: "USR-1013", firstName: "Dawit", lastName: "Mekonnen",
    email: "settlement@accisure.com", phone: "+1 (555) 201-4412",
    role: "Settlement Approver", createdAt: "2026-10-10",
  }),
  demoAccount({
    id: "USR-1014", firstName: "Selam", lastName: "Tadesse",
    email: "recovery@accisure.com", phone: "+1 (555) 201-4413",
    role: "Recovery Officer", createdAt: "2026-10-11",
  }),
  demoAccount({
    id: "USR-1015", firstName: "Yonas", lastName: "Girum",
    email: "tender@accisure.com", phone: "+1 (555) 201-4414",
    role: "Tender Officer", createdAt: "2026-10-12",
  }),
  demoAccount({
    id: "USR-1016", firstName: "Meron", lastName: "Alemu",
    email: "support@accisure.com", phone: "+1 (555) 201-4415",
    role: "Customer Service", createdAt: "2026-10-13",
  }),
  demoAccount({
    id: "USR-1017", firstName: "Solomon", lastName: "Hailu",
    email: "auditor@accisure.com", phone: "+1 (555) 201-4416",
    role: "Auditor", createdAt: "2026-10-14",
  }),
  demoAccount({
    id: "USR-1018", firstName: "Rahel", lastName: "Kebede",
    email: "management@accisure.com", phone: "+1 (555) 201-4417",
    role: "Management", createdAt: "2026-10-15",
  }),
];

const INITIAL_STORE: AuthStoreState = {
  accounts: SEED_ACCOUNTS,
  currentUserId: null,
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
};

const listeners = new Set<() => void>();
let cached: { raw: string; state: AuthStoreState } | undefined;

const emailKey = (email: string) => email.trim().toLowerCase();
const emptySubscription = () => () => {};
const initialSnapshot = () => INITIAL_STORE;

function resolveIdentifierString(raw: string): string {
  const normalized = normalizeAuthIdentifier(raw);
  if (normalized) return normalized.value;
  return emailKey(raw);
}

function findAccount(state: AuthStoreState, identifier: string): UserAccount | undefined {
  const normalized = normalizeAuthIdentifier(identifier);
  if (normalized?.kind === "phone") {
    return state.accounts.find((account) => {
      const accountPhone = normalizeEthiopianPhone(account.phone);
      return accountPhone === normalized.value || account.phone.trim() === normalized.value;
    });
  }
  const key = normalized?.value ?? emailKey(identifier);
  return state.accounts.find(({ email }) => emailKey(email) === key);
}

function attemptKeyFor(account: UserAccount | undefined, identifier: string): string {
  return account ? account.id : resolveIdentifierString(identifier);
}

function challengeKeyFor(
  purpose: OtpPurpose,
  account: UserAccount | undefined,
  identifier: string
): string {
  return `${purpose}:${account ? account.id : resolveIdentifierString(identifier)}`;
}

function normalizeStoredRole(role: string): UserRole {
  if (role === "Insurance Staff") return "Insurance Officer";
  return migrateLegacyPlatformRole(role as UserRole);
}

function isRemovedStaffDemo(account: { id: string; email: string }) {
  return account.id === "USR-DEMO-STAFF" || emailKey(account.email) === "staff@accisure.com";
}

function settleStoredRoles(roles: UserRole[]): UserRole[] {
  const unique = [...new Set(roles)];
  const hasPlatform = unique.includes("Platform Administrator");
  const hasWorkspace = unique.some(isInsurerWorkspaceRole);
  if (hasPlatform && hasWorkspace) {
    return unique.filter((role) => role !== "Platform Administrator");
  }
  return unique;
}

function restoreAccounts(saved: UserAccount[]): UserAccount[] {
  const accounts: UserAccount[] = saved.flatMap((account) => {
    if (isRemovedStaffDemo(account)) return [];
    const storedRoles =
      Array.isArray(account.roles) && account.roles.length
        ? account.roles.map((role) => normalizeStoredRole(role))
        : [normalizeStoredRole(account.role)];
    const roles = settleStoredRoles(storedRoles);
    const platformOnly = roles.length > 0 && roles.every((role) => role === "Platform Administrator");
    const allowedPlatform = new Set<Permission>(PLATFORM_ADMIN_PERMISSIONS);
    const customPermissions = Array.isArray(account.customPermissions)
      ? account.customPermissions
      : [];
    const insurerId =
      account.insurerId ??
      (account.isSeed && roles.some((role) => isInsurerWorkspaceRole(role))
        ? "insurer-demo-001"
        : undefined);
    return [{
      ...account,
      role: roles[0],
      roles,
      insurerId,
      customPermissions: platformOnly
        ? customPermissions.filter((permission) => allowedPlatform.has(permission))
        : customPermissions,
    }];
  });
  for (const seed of SEED_ACCOUNTS) {
    if (
      !accounts.some(
        ({ id, email }) =>
          id === seed.id || emailKey(email) === emailKey(seed.email)
      )
    ) {
      accounts.push({
        ...seed,
        customPermissions: seed.customPermissions ?? [],
      });
    }
  }
  return accounts;
}

function readStore(): AuthStoreState {
  if (typeof window === "undefined") return INITIAL_STORE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return INITIAL_STORE;
    if (cached?.raw === raw) return cached.state;

    const saved = JSON.parse(raw) as Partial<AuthStoreState>;
    const accounts = Array.isArray(saved.accounts) ? restoreAccounts(saved.accounts) : SEED_ACCOUNTS;
    const state: AuthStoreState = {
      accounts,
      currentUserId: accounts.some(({ id }) => id === saved.currentUserId)
        ? saved.currentUserId ?? null
        : null,
      pendingEmail: saved.pendingEmail ?? null,
      pendingIdentifier: saved.pendingIdentifier ?? saved.pendingEmail ?? null,
      pendingAuthPurpose: saved.pendingAuthPurpose ?? null,
      pendingTotpUserId: saved.pendingTotpUserId ?? null,
      pendingTotpIdentifier: saved.pendingTotpIdentifier ?? null,
      rememberedEmail:
        saved.rememberedEmail && emailKey(saved.rememberedEmail) === "staff@accisure.com"
          ? null
          : saved.rememberedEmail ?? null,
      verificationCodes: saved.verificationCodes ?? {},
      recoveryRequests: saved.recoveryRequests ?? {},
      otpChallenges: saved.otpChallenges ?? {},
      loginAttempts: saved.loginAttempts ?? {},
    };
    cached = { raw, state };
    return state;
  } catch {
    return INITIAL_STORE;
  }
}

function writeStore(state: AuthStoreState) {
  const raw = JSON.stringify(state);
  window.localStorage.setItem(STORAGE_KEY, raw);
  cached = { raw, state };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === STORAGE_KEY || key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function activeUser(state: AuthStoreState): UserAccount | null {
  const user = state.accounts.find(({ id }) => id === state.currentUserId);
  return user && canAccessProtectedApp(user).ok ? user : null;
}

function authorized(state: AuthStoreState, ...permissions: Permission[]): boolean {
  const user = activeUser(state);
  if (!user) return false;
  const granted = resolveEffectivePermissions(user);
  return permissions.some((permission) => granted.includes(permission));
}

function canProvisionAccounts(state: AuthStoreState): boolean {
  const user = activeUser(state);
  return !!user && user.roles.includes("Platform Administrator") &&
    resolveEffectivePermissions(user).includes("user:manage");
}

function replaceAccount(state: AuthStoreState, next: UserAccount) {
  return state.accounts.map((account) => account.id === next.id ? next : account);
}

function nextAccountId(accounts: UserAccount[]): string {
  const assignedIds = new Set(accounts.map(({ id }) => id));
  let number = 1001 + accounts.length;
  while (assignedIds.has(`USR-${number}`)) number += 1;
  return `USR-${number}`;
}

function accountProfile(state: AuthStoreState, payload: RegistrationPayload) {
  // Select profile fields explicitly; never copy authorization or policy fields.
  const normalizedPhone = normalizePhoneNumber(payload.phone) ?? payload.phone.trim();
  return {
    id: nextAccountId(state.accounts),
    firstName: payload.firstName.trim(),
    middleName: payload.middleName?.trim() || undefined,
    lastName: payload.lastName.trim(),
    email: emailKey(payload.email),
    phone: normalizedPhone,
    password: payload.password,
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

const failure = (error: string): AuthActionResult => ({ ok: false, error });
const generateCode = () => String(Math.floor(100000 + Math.random() * 900000));

function readLockout(
  state: AuthStoreState,
  attemptKey: string,
  now: number
): { locked: boolean; lockedUntil: string | null; remainingSeconds: number } {
  const entry = state.loginAttempts[attemptKey];
  if (!entry?.lockedUntil) {
    return { locked: false, lockedUntil: null, remainingSeconds: 0 };
  }
  const untilMs = Date.parse(entry.lockedUntil);
  if (Number.isNaN(untilMs) || now >= untilMs) {
    return { locked: false, lockedUntil: null, remainingSeconds: 0 };
  }
  return {
    locked: true,
    lockedUntil: entry.lockedUntil,
    remainingSeconds: Math.max(1, Math.ceil((untilMs - now) / 1000)),
  };
}

function lockedResult(
  lockedUntil: string,
  remainingSeconds: number
): AuthActionResult {
  const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));
  return {
    ok: false,
    accountState: "Locked",
    lockDurationMinutes: LOCKOUT_DURATION_MINUTES,
    lockedUntil,
    remainingLockSeconds: remainingSeconds,
    remainingAttempts: 0,
    error: `Account locked for ${LOCKOUT_DURATION_MINUTES} minutes after ${MAX_FAILED_AUTH_ATTEMPTS} unsuccessful attempts. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"}.`,
  };
}

function recordFailedAuthAttempt(
  state: AuthStoreState,
  attemptKey: string,
  now: number,
  baseError: string
): { nextAttempts: Record<string, LoginAttemptState>; result: AuthActionResult } {
  const existing = state.loginAttempts[attemptKey];
  const wasExpiredLock =
    existing?.lockedUntil != null && now >= Date.parse(existing.lockedUntil);
  const currentCount = wasExpiredLock ? 0 : (existing?.count ?? 0);
  const nextCount = currentCount + 1;

  if (nextCount >= MAX_FAILED_AUTH_ATTEMPTS) {
    const lockedUntil = new Date(now + LOCKOUT_DURATION_MS).toISOString();
    const nextAttempts = {
      ...state.loginAttempts,
      [attemptKey]: { count: nextCount, lockedUntil },
    };
    return {
      nextAttempts,
      result: lockedResult(lockedUntil, LOCKOUT_DURATION_MINUTES * 60),
    };
  }

  const remainingAttempts = MAX_FAILED_AUTH_ATTEMPTS - nextCount;
  const nextAttempts = {
    ...state.loginAttempts,
    [attemptKey]: { count: nextCount, lockedUntil: null },
  };
  return {
    nextAttempts,
    result: {
      ok: false,
      remainingAttempts,
      error: `${baseError} (${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining before ${LOCKOUT_DURATION_MINUTES}-minute lockout.)`,
    },
  };
}

function clearAttemptsMap(
  attempts: Record<string, LoginAttemptState>,
  attemptKey: string
): Record<string, LoginAttemptState> {
  if (!(attemptKey in attempts)) return attempts;
  const next = { ...attempts };
  delete next[attemptKey];
  return next;
}

function toChallengeSummary(
  challenge: OtpChallenge,
  status: OtpChallengeStatus,
  now: number,
  includeCode = false
): OtpChallengeSummary {
  const resendMs = Date.parse(challenge.resendAvailableAt);
  const retryAfterSeconds =
    !Number.isNaN(resendMs) && now < resendMs
      ? Math.max(1, Math.ceil((resendMs - now) / 1000))
      : 0;
  return {
    identifier: challenge.identifier,
    purpose: challenge.purpose,
    status,
    expiresAt: challenge.expiresAt,
    resendAvailableAt: challenge.resendAvailableAt,
    retryAfterSeconds: retryAfterSeconds > 0 ? retryAfterSeconds : undefined,
    remainingResends: Math.max(0, challenge.maxResends - challenge.resendCount),
    ...(includeCode ? { code: challenge.code } : {}),
  };
}

function createChallengeRecord(
  identifier: string,
  purpose: OtpPurpose,
  now: number,
  resendCount = 0
): OtpChallenge {
  const isRateLimitedWindow = resendCount >= OTP_MAX_RESENDS;
  const cooldownMs = isRateLimitedWindow
    ? LOCKOUT_DURATION_MS
    : OTP_RESEND_COOLDOWN_SECONDS * 1000;
  return {
    code: generateCode(),
    identifier,
    purpose,
    expiresAt: new Date(now + OTP_EXPIRY_SECONDS * 1000).toISOString(),
    resendAvailableAt: new Date(now + cooldownMs).toISOString(),
    resendCount,
    maxResends: OTP_MAX_RESENDS,
    attempts: 0,
    maxAttempts: MAX_FAILED_AUTH_ATTEMPTS,
  };
}

function issueOtpInternal(
  state: AuthStoreState,
  identifier: string,
  purpose: OtpPurpose,
  now: number,
  options: { bypassCooldown?: boolean } = {}
): AuthActionResult {
  const resolved = resolveIdentifierString(identifier);
  if (!resolved) {
    return failure("Enter a valid +251 phone number or email address.");
  }

  const account = findAccount(state, identifier);
  const aKey = attemptKeyFor(account, identifier);
  const lock = readLockout(state, aKey, now);
  if (lock.locked && lock.lockedUntil) {
    return lockedResult(lock.lockedUntil, lock.remainingSeconds);
  }

  if (!account) {
    return failure(
      purpose === "recovery"
        ? "No registered account was found with that phone number or email address."
        : "No registered account matches that phone number or email address."
    );
  }

  if (account.status === "Suspended") {
    return {
      ok: false,
      accountState: "Suspended",
      error:
        purpose === "recovery"
          ? "Suspended accounts cannot initiate self-service password recovery."
          : "This account has been suspended and cannot receive OTP authentication.",
    };
  }

  const cKey = challengeKeyFor(purpose, account, identifier);
  const existing = state.otpChallenges[cKey];
  let nextResendCount = 0;

  if (existing && !options.bypassCooldown) {
    const resendMs = Date.parse(existing.resendAvailableAt);
    if (!Number.isNaN(resendMs) && now < resendMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((resendMs - now) / 1000));
      const limitHit = existing.resendCount >= existing.maxResends;
      return {
        ok: false,
        error: limitHit
          ? `Maximum OTP resend limit reached. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`
          : `Please wait ${retryAfterSeconds} second(s) before requesting another OTP.`,
        otpChallenge: toChallengeSummary(existing, "rate-limited", now),
      };
    }
    nextResendCount =
      existing.resendCount >= existing.maxResends ? 0 : existing.resendCount + 1;
  }

  const challenge = createChallengeRecord(resolved, purpose, now, nextResendCount);
  const nextVerificationCodes =
    purpose === "verification"
      ? { ...state.verificationCodes, [emailKey(account.email)]: challenge.code }
      : state.verificationCodes;
  const nextRecoveryRequests =
    purpose === "recovery"
      ? { ...state.recoveryRequests, [emailKey(account.email)]: challenge.code }
      : state.recoveryRequests;

  writeStore({
    ...state,
    pendingEmail: account.email,
    pendingIdentifier: resolved,
    pendingAuthPurpose: purpose,
    verificationCodes: nextVerificationCodes,
    recoveryRequests: nextRecoveryRequests,
    otpChallenges: { ...state.otpChallenges, [cKey]: challenge },
  });

  const summary = toChallengeSummary(challenge, "sent", now, true);
  return {
    ok: true,
    recoveryCode: challenge.code,
    otpChallenge: summary,
    info:
      purpose === "recovery"
        ? `Recovery OTP sent to ${resolved}. Code expires in ${Math.round(OTP_EXPIRY_SECONDS / 60)} minutes.`
        : `A 6-digit OTP has been sent to ${resolved}. Code expires in ${Math.round(OTP_EXPIRY_SECONDS / 60)} minutes.`,
  };
}

function finalizeAuthenticatedSession(
  state: AuthStoreState,
  account: UserAccount,
  rememberMe: boolean,
  attemptKey: string
): AuthActionResult {
  const access = canAccessProtectedApp(account);
  if (account.status === "Suspended") {
    writeStore({
      ...state,
      currentUserId: null,
      pendingEmail: null,
      pendingIdentifier: null,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
      loginAttempts: clearAttemptsMap(state.loginAttempts, attemptKey),
    });
    return {
      ok: false,
      accountState: "Suspended",
      error: `${access.error} Contact a Platform Administrator.`,
    };
  }

  if (!access.ok) {
    if (access.redirectTo === "/verify-otp") {
      const now = Date.now();
      const targetIdentifier =
        normalizeEthiopianPhone(account.phone) ?? account.email;
      const cKey = challengeKeyFor("verification", account, targetIdentifier);
      const existing = state.otpChallenges[cKey];
      const hasFresh =
        existing && !Number.isNaN(Date.parse(existing.expiresAt)) && now < Date.parse(existing.expiresAt);
      const challenge = hasFresh
        ? existing
        : createChallengeRecord(targetIdentifier, "verification", now, 0);

      writeStore({
        ...state,
        currentUserId: null,
        pendingEmail: account.email,
        pendingIdentifier: targetIdentifier,
        pendingAuthPurpose: "verification",
        pendingTotpUserId: null,
        pendingTotpIdentifier: null,
        verificationCodes: {
          ...state.verificationCodes,
          [emailKey(account.email)]: challenge.code,
        },
        otpChallenges: { ...state.otpChallenges, [cKey]: challenge },
        loginAttempts: clearAttemptsMap(state.loginAttempts, attemptKey),
      });

      return {
        ok: false,
        accountState: "Pending",
        error: "Your account requires OTP verification before sign-in can complete.",
        redirectTo: access.redirectTo,
        otpChallenge: toChallengeSummary(challenge, "sent", now, true),
      };
    }

    writeStore({
      ...state,
      currentUserId: null,
      pendingEmail: account.email,
      pendingIdentifier: normalizeEthiopianPhone(account.phone) ?? account.email,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
      loginAttempts: clearAttemptsMap(state.loginAttempts, attemptKey),
    });
    return {
      ok: false,
      accountState: "Pending",
      error: "Your account is pending administrator activation before sign-in can complete.",
      redirectTo: access.redirectTo,
    };
  }

  writeStore({
    ...state,
    currentUserId: account.id,
    pendingEmail: null,
    pendingIdentifier: null,
    pendingAuthPurpose: null,
    pendingTotpUserId: null,
    pendingTotpIdentifier: null,
    rememberedEmail: rememberMe ? account.email : null,
    loginAttempts: clearAttemptsMap(state.loginAttempts, attemptKey),
  });
  const roles = account.roles?.length ? account.roles : [account.role];
  return { ok: true, redirectTo: homePathForRoles(roles) };
}

function verifyOtpInternal(
  state: AuthStoreState,
  identifier: string,
  code: string,
  purpose: OtpPurpose,
  rememberMe: boolean,
  now: number
): AuthActionResult {
  const account = findAccount(state, identifier);
  const aKey = attemptKeyFor(account, identifier);

  const lock = readLockout(state, aKey, now);
  if (lock.locked && lock.lockedUntil) {
    return lockedResult(lock.lockedUntil, lock.remainingSeconds);
  }

  if (!account) {
    return failure("No registered account matches that phone number or email address.");
  }

  const cKey = challengeKeyFor(purpose, account, identifier);
  const challenge = state.otpChallenges[cKey];
  const resolved = challenge?.identifier ?? resolveIdentifierString(identifier);
  const legacyEmailKey = emailKey(account.email);
  const legacyCode =
    purpose === "verification"
      ? state.verificationCodes[legacyEmailKey]
      : purpose === "recovery"
        ? state.recoveryRequests[legacyEmailKey]
        : undefined;

  if (!challenge && !legacyCode) {
    return {
      ok: false,
      error: "No active OTP code was found. Please request a new OTP.",
      otpChallenge: {
        identifier: resolved,
        purpose,
        status: "expired",
        expiresAt: new Date(now).toISOString(),
        resendAvailableAt: new Date(now).toISOString(),
        remainingResends: OTP_MAX_RESENDS,
      },
    };
  }

  if (challenge && now > Date.parse(challenge.expiresAt)) {
    return {
      ok: false,
      error: "This OTP has expired. Request a new code to continue.",
      otpChallenge: toChallengeSummary(challenge, "expired", now),
    };
  }

  const expectedCode = challenge?.code ?? legacyCode;
  if (code.trim() !== expectedCode) {
    const { nextAttempts, result } = recordFailedAuthAttempt(
      state,
      aKey,
      now,
      "Invalid OTP code."
    );
    const updatedChallenges = challenge
      ? {
          ...state.otpChallenges,
          [cKey]: { ...challenge, attempts: challenge.attempts + 1 },
        }
      : state.otpChallenges;
    writeStore({
      ...state,
      otpChallenges: updatedChallenges,
      loginAttempts: nextAttempts,
    });
    return {
      ...result,
      otpChallenge: challenge
        ? toChallengeSummary(
            { ...challenge, attempts: challenge.attempts + 1 },
            "invalid",
            now
          )
        : undefined,
    };
  }

  const nextChallenges = { ...state.otpChallenges };
  delete nextChallenges[cKey];
  const nextAttempts = clearAttemptsMap(state.loginAttempts, aKey);

  if (purpose === "login") {
    const refreshedState: AuthStoreState = {
      ...state,
      otpChallenges: nextChallenges,
      loginAttempts: nextAttempts,
    };
    return finalizeAuthenticatedSession(refreshedState, account, rememberMe, aKey);
  }

  const nextVerificationCodes = { ...state.verificationCodes };
  if (purpose === "verification") {
    delete nextVerificationCodes[legacyEmailKey];
  }

  const updatedAccount: UserAccount =
    purpose === "verification"
      ? {
          ...account,
          emailVerified: true,
          phoneVerified: true,
          status: account.status === "Suspended" ? "Suspended" : "Active",
        }
      : account;

  writeStore({
    ...state,
    accounts: replaceAccount(state, updatedAccount),
    pendingEmail:
      state.pendingEmail && emailKey(state.pendingEmail) === legacyEmailKey
        ? null
        : state.pendingEmail,
    pendingIdentifier: null,
    pendingAuthPurpose: null,
    verificationCodes: nextVerificationCodes,
    otpChallenges: nextChallenges,
    loginAttempts: nextAttempts,
  });

  return {
    ok: true,
    accountState: updatedAccount.status,
    otpChallenge: challenge
      ? toChallengeSummary(challenge, "verified", now)
      : undefined,
    info:
      updatedAccount.status === "Suspended"
        ? "OTP verified successfully. Your account remains suspended."
        : "OTP verified successfully. Your account is now active.",
  };
}

function registerPendingAccount(
  payload: RegistrationPayload,
  role: UserRole
): AuthActionResult {
  const state = readStore();
  const key = emailKey(payload.email);
  if (!isValidEmail(key)) return failure("Enter a valid email address.");
  if (findAccount(state, key)) {
    return failure("An account with this email address already exists. Sign in or recover your password instead.");
  }

  const normalizedPhone = normalizePhoneNumber(payload.phone);
  if (normalizedPhone) {
    const duplicatePhone = state.accounts.some(
      (existing) => normalizePhoneNumber(existing.phone) === normalizedPhone
    );
    if (duplicatePhone) {
      return failure("An account with this phone number already exists. Sign in or recover your password instead.");
    }
  }

  const account: UserAccount = {
    ...accountProfile(state, payload),
    role,
    roles: [role],
    customPermissions: [],
    status: "Pending",
    emailVerified: false,
    companyLegalName: payload.companyLegalName?.trim() || undefined,
  };

  const now = Date.now();
  const targetIdentifier = normalizedPhone ?? key;
  const challenge = createChallengeRecord(targetIdentifier, "verification", now, 0);
  const cKey = challengeKeyFor("verification", account, targetIdentifier);

  writeStore({
    ...state,
    accounts: [account, ...state.accounts],
    pendingEmail: key,
    pendingIdentifier: targetIdentifier,
    pendingAuthPurpose: "verification",
    verificationCodes: { ...state.verificationCodes, [key]: challenge.code },
    otpChallenges: { ...state.otpChallenges, [cKey]: challenge },
  });
  return {
    ok: true,
    accountState: "Pending",
    otpChallenge: toChallengeSummary(challenge, "sent", now, true),
    redirectTo: `/verify-otp?identifier=${encodeURIComponent(targetIdentifier)}&purpose=verification&code=${challenge.code}`,
    info: "Registration submitted. Enter the 6-digit OTP to verify and activate your account.",
  };
}

// Actions read the latest store at call time, before React necessarily rerenders.
const actions = {
  findVehicleOwnerByEmail(email) {
    const account = findAccount(readStore(), emailKey(email));
    if (!account?.roles.includes("Vehicle Owner")) return null;
    return { id: account.id, email: account.email };
  },

  login(identifier, password, rememberMe = false) {
    const state = readStore();
    const now = Date.now();
    const account = findAccount(state, identifier);
    const aKey = attemptKeyFor(account, identifier);

    const lock = readLockout(state, aKey, now);
    if (lock.locked && lock.lockedUntil) {
      return lockedResult(lock.lockedUntil, lock.remainingSeconds);
    }

    if (!account || account.password !== password) {
      const { nextAttempts, result } = recordFailedAuthAttempt(
        state,
        aKey,
        now,
        "Invalid phone number, email, or password."
      );
      writeStore({
        ...state,
        currentUserId: null,
        pendingTotpUserId: null,
        pendingTotpIdentifier: null,
        loginAttempts: nextAttempts,
      });
      return result;
    }

    return finalizeAuthenticatedSession(state, account, rememberMe, aKey);
  },

  requestOtp(identifier, purpose = "login") {
    return issueOtpInternal(readStore(), identifier, purpose, Date.now());
  },

  resendOtp(identifier, purpose = "verification") {
    return issueOtpInternal(readStore(), identifier, purpose, Date.now());
  },

  verifyOtp(identifier, code, purpose = "verification", rememberMe = false) {
    return verifyOtpInternal(readStore(), identifier, code, purpose, rememberMe, Date.now());
  },

  verifyTotpLogin(identifier, code, rememberMe = false) {
    const state = readStore();
    const now = Date.now();
    const account =
      (state.pendingTotpUserId
        ? state.accounts.find(({ id }) => id === state.pendingTotpUserId)
        : undefined) ?? findAccount(state, identifier);

    if (!account || !account.totpEnabled || !account.totpSecret) {
      return failure("No pending staff two-factor challenge found. Sign in again.");
    }

    const aKey = attemptKeyFor(account, identifier);
    const lock = readLockout(state, aKey, now);
    if (lock.locked && lock.lockedUntil) {
      return lockedResult(lock.lockedUntil, lock.remainingSeconds);
    }

    if (!verifyTotpCode(account.totpSecret, code, now)) {
      const { nextAttempts, result } = recordFailedAuthAttempt(
        state,
        aKey,
        now,
        "Invalid authenticator (TOTP) code."
      );
      writeStore({
        ...state,
        pendingTotpUserId: result.accountState === "Locked" ? null : account.id,
        loginAttempts: nextAttempts,
      });
      return result;
    }

    const access = canAccessProtectedApp(account);
    if (!access.ok) {
      writeStore({
        ...state,
        currentUserId: null,
        pendingTotpUserId: null,
        pendingTotpIdentifier: null,
        loginAttempts: clearAttemptsMap(state.loginAttempts, aKey),
      });
      return {
        ok: false,
        accountState: account.status,
        error: access.error ?? "Your account is not permitted to sign in.",
        redirectTo: access.redirectTo,
      };
    }

    writeStore({
      ...state,
      currentUserId: account.id,
      pendingEmail: null,
      pendingIdentifier: null,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
      rememberedEmail: rememberMe ? account.email : null,
      loginAttempts: clearAttemptsMap(state.loginAttempts, aKey),
    });
    const roles = account.roles?.length ? account.roles : [account.role];
    return { ok: true, redirectTo: homePathForRoles(roles) };
  },

  cancelTotpLogin() {
    const state = readStore();
    writeStore({
      ...state,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
    });
  },

  beginTotpSetup() {
    const state = readStore();
    const account = activeUser(state);
    if (!account) {
      return { ok: false, error: "You must be signed in to configure two-factor authentication." };
    }
    if (!isStaffAccount(account)) {
      return { ok: false, error: "TOTP two-factor authentication is reserved for staff accounts." };
    }
    const secret = generateTotpSecret();
    return {
      ok: true,
      secret,
      otpAuthUri: buildTotpUri(secret, account.email),
    };
  },

  enableTotp(secret, code) {
    const state = readStore();
    const account = activeUser(state);
    if (!account) return failure("You must be signed in to enable TOTP.");
    if (!isStaffAccount(account)) {
      return failure("TOTP two-factor authentication is reserved for staff accounts.");
    }
    if (!verifyTotpCode(secret, code, Date.now())) {
      return failure("Invalid 6-digit TOTP verification code. Check your authenticator clock and retry.");
    }
    writeStore({
      ...state,
      accounts: replaceAccount(state, {
        ...account,
        totpEnabled: true,
        totpSecret: secret,
      }),
    });
    return { ok: true, info: "Staff two-factor authentication (TOTP) is now enabled." };
  },

  disableTotp(currentPassword) {
    const state = readStore();
    const account = activeUser(state);
    if (!account) return failure("You must be signed in to disable TOTP.");
    if (account.password !== currentPassword) {
      return failure("Current password is incorrect.");
    }
    const nextAccount = { ...account };
    delete nextAccount.totpEnabled;
    delete nextAccount.totpSecret;
    writeStore({
      ...state,
      accounts: replaceAccount(state, nextAccount),
    });
    return { ok: true, info: "Staff two-factor authentication (TOTP) has been disabled." };
  },

  getOtpChallenge(identifier, purpose = "verification") {
    const state = readStore();
    const now = Date.now();
    const account = findAccount(state, identifier);
    const cKey = challengeKeyFor(purpose, account, identifier);
    const challenge = state.otpChallenges[cKey];
    if (!challenge) return null;
    const expired = now > Date.parse(challenge.expiresAt);
    return toChallengeSummary(challenge, expired ? "expired" : "sent", now);
  },

  getLockoutStatus(identifier) {
    const state = readStore();
    const account = findAccount(state, identifier);
    const aKey = attemptKeyFor(account, identifier);
    return readLockout(state, aKey, Date.now());
  },

  registerCustomer(payload) {
    return registerPendingAccount(payload, customerRegistrationRole());
  },

  registerInsurerApplicant(payload) {
    return registerPendingAccount(payload, "Insurer Applicant");
  },

  createAccountByAdmin(payload) {
    const state = readStore();
    if (!canProvisionAccounts(state)) {
      return failure("Only Platform Administrators can provision staff or user accounts.");
    }

    const key = emailKey(payload.email);
    if (!isValidEmail(key)) return failure("Enter a valid email address.");
    if (findAccount(state, key)) return failure("An account with this email address already exists.");
    const roles = [...new Set((payload.roles?.length ? payload.roles : [payload.role]).map(migrateLegacyPlatformRole))];
    const platformChange = platformAccessChangeAllowed(roles, payload.customPermissions ?? []);
    if (!platformChange.ok) return failure(platformChange.error);
    const applicantChange = applicantRoleChangeAllowed(
      [],
      roles,
      payload.customPermissions ?? []
    );
    if (!applicantChange.ok) return failure(applicantChange.error);
    const insurerId = roles.some(isInsurerWorkspaceRole)
      ? payload.insurerId?.trim() || undefined
      : undefined;
    const account: UserAccount = {
      ...accountProfile(state, payload),
      role: roles[0],
      roles,
      ...(insurerId ? { insurerId } : {}),
      customPermissions: [...(payload.customPermissions ?? [])],
      status: "Active",
      emailVerified: true,
      phoneVerified: true,
    };
    writeStore({ ...state, accounts: [account, ...state.accounts] });
    return { ok: true, info: `Account provisioned for ${account.email} (${roles.join(", ")}).` };
  },

  acceptInvitedAccount(payload) {
    const state = readStore();
    const key = emailKey(payload.email);
    if (!isValidEmail(key)) return failure("Enter a valid email address.");
    if (findAccount(state, key)) {
      return failure("An account with this email address already exists.");
    }
    const normalizedPhone = normalizeEthiopianPhone(payload.phone);
    if (!normalizedPhone) {
      return failure("Enter a valid Ethiopian phone number in +251 format.");
    }
    if (findAccount(state, normalizedPhone)) {
      return failure("An account with this phone number already exists.");
    }
    const normalizedRole = migrateLegacyPlatformRole(payload.role);
    const insurerId = isInsurerWorkspaceRole(normalizedRole)
      ? payload.insurerId?.trim() || undefined
      : undefined;
    if (isInsurerWorkspaceRole(normalizedRole) && !insurerId) {
      return failure("This invitation is missing an approved insurance company workspace.");
    }
    const account: UserAccount = {
      ...accountProfile(state, { ...payload, phone: normalizedPhone }),
      role: normalizedRole,
      roles: [normalizedRole],
      ...(insurerId ? { insurerId } : {}),
      customPermissions: [],
      status: "Active",
      emailVerified: true,
      phoneVerified: true,
    };
    writeStore({ ...state, accounts: [account, ...state.accounts] });
    return {
      ok: true,
      accountId: account.id,
      info: `Account activated for ${account.email} (${normalizedRole}).`,
    };
  },

  updateAccountAccess(accountId, roles, customPermissions, insurerId) {
    const state = readStore();
    if (!authorized(state, "role:manage", "user:manage")) {
      return failure("You are not authorized to modify user roles or permissions.");
    }
    if (!roles.length) return failure("At least one role must remain assigned to the user.");
    const nextRoles = [...new Set(roles.map(migrateLegacyPlatformRole))];
    const platformChange = platformAccessChangeAllowed(nextRoles, customPermissions);
    if (!platformChange.ok) return failure(platformChange.error);
    const applicantChange = applicantRoleChangeAllowed(
      state.accounts.find(({ id }) => id === accountId)?.roles ?? [],
      nextRoles,
      customPermissions
    );
    if (!applicantChange.ok) return failure(applicantChange.error);
    const account = state.accounts.find(({ id }) => id === accountId);
    if (!account) return failure("No account found for that ID.");
    const customerRole = customerRegistrationRole();
    const grantsStaffRole = roles.some((role) =>
      role !== customerRole && !account.roles.includes(role),
    );
    const existingCustomPermissions = new Set(account.customPermissions?.map(normalizePermission));
    const grantsCustomPermission = customPermissions.some((permission) =>
      !existingCustomPermissions.has(normalizePermission(permission)),
    );
    if ((grantsStaffRole || grantsCustomPermission) && !canProvisionAccounts(state)) {
      return failure("Only Platform Administrators can grant staff or administrator roles or new custom permissions.");
    }

    const nextInsurerId = nextRoles.some(isInsurerWorkspaceRole)
      ? insurerId !== undefined
        ? insurerId.trim() || undefined
        : account.insurerId
      : undefined;

    const nextAccount: UserAccount = {
      ...account,
      role: nextRoles[0],
      roles: nextRoles,
      customPermissions: [...customPermissions],
    };
    if (nextInsurerId) {
      nextAccount.insurerId = nextInsurerId;
    } else {
      delete nextAccount.insurerId;
    }
    writeStore({
      ...state,
      accounts: replaceAccount(state, nextAccount),
    });
    return { ok: true, info: `Updated roles and permissions for ${accountId}.` };
  },

  verifyEmail(identifier, code) {
    return verifyOtpInternal(readStore(), identifier, code, "verification", false, Date.now());
  },

  resendVerification(identifier) {
    return issueOtpInternal(readStore(), identifier, "verification", Date.now());
  },

  requestPasswordReset(identifier) {
    return issueOtpInternal(readStore(), identifier, "recovery", Date.now());
  },

  resetPassword(identifier, code, newPassword) {
    const state = readStore();
    const now = Date.now();
    const account = findAccount(state, identifier);
    if (!account) {
      return failure("No account found for that phone number or email address.");
    }

    const aKey = attemptKeyFor(account, identifier);
    const lock = readLockout(state, aKey, now);
    if (lock.locked && lock.lockedUntil) {
      return lockedResult(lock.lockedUntil, lock.remainingSeconds);
    }

    if (account.status === "Suspended") {
      return {
        ok: false,
        accountState: "Suspended",
        error: "Suspended accounts cannot use self-service password recovery.",
      };
    }

    const cKey = challengeKeyFor("recovery", account, identifier);
    const challenge = state.otpChallenges[cKey];
    const key = emailKey(account.email);
    const legacyCode = state.recoveryRequests[key];

    if (!challenge && !legacyCode) {
      return {
        ok: false,
        error: "No active recovery OTP was found. Please request a new recovery code.",
        otpChallenge: {
          identifier: resolveIdentifierString(identifier),
          purpose: "recovery",
          status: "expired",
          expiresAt: new Date(now).toISOString(),
          resendAvailableAt: new Date(now).toISOString(),
          remainingResends: OTP_MAX_RESENDS,
        },
      };
    }

    if (challenge && now > Date.parse(challenge.expiresAt)) {
      return {
        ok: false,
        error: "Recovery OTP has expired. Please request a new recovery code.",
        otpChallenge: toChallengeSummary(challenge, "expired", now),
      };
    }

    const expectedCode = challenge?.code ?? legacyCode;
    if (code.trim() !== expectedCode) {
      const { nextAttempts, result } = recordFailedAuthAttempt(
        state,
        aKey,
        now,
        "Invalid recovery OTP code."
      );
      const updatedChallenges = challenge
        ? {
            ...state.otpChallenges,
            [cKey]: { ...challenge, attempts: challenge.attempts + 1 },
          }
        : state.otpChallenges;
      writeStore({
        ...state,
        otpChallenges: updatedChallenges,
        loginAttempts: nextAttempts,
      });
      return {
        ...result,
        otpChallenge: challenge
          ? toChallengeSummary(
              { ...challenge, attempts: challenge.attempts + 1 },
              "invalid",
              now
            )
          : undefined,
      };
    }

    const requests = { ...state.recoveryRequests };
    delete requests[key];
    const nextChallenges = { ...state.otpChallenges };
    delete nextChallenges[cKey];

    writeStore({
      ...state,
      accounts: replaceAccount(state, { ...account, password: newPassword }),
      recoveryRequests: requests,
      otpChallenges: nextChallenges,
      loginAttempts: clearAttemptsMap(state.loginAttempts, aKey),
    });
    return {
      ok: true,
      otpChallenge: challenge
        ? toChallengeSummary(challenge, "verified", now)
        : undefined,
      info: "Password updated successfully. You can now sign in with your new password.",
    };
  },

  changePassword(currentPassword, newPassword) {
    const state = readStore();
    const account = activeUser(state);
    if (!account) return failure("You must be signed in to change password.");
    if (account.password !== currentPassword) return failure("Current password is incorrect.");
    writeStore({ ...state, accounts: replaceAccount(state, { ...account, password: newPassword }) });
    return { ok: true, info: "Your password has been updated." };
  },

  updateAccountStatus(accountId, status) {
    const state = readStore();
    if (!authorized(state, "user:manage")) {
      return failure("Only Platform Administrators can activate or suspend accounts.");
    }
    const account = state.accounts.find(({ id }) => id === accountId);
    if (!account) return failure("No account found for that ID.");
    const updated = { ...account, status };
    writeStore({
      ...state,
      accounts: replaceAccount(state, updated),
      currentUserId: state.currentUserId === accountId && !canAccessProtectedApp(updated).ok
        ? null
        : state.currentUserId,
    });
    return { ok: true, info: `Account ${accountId} status changed to ${status}.` };
  },

  logout() {
    writeStore({
      ...readStore(),
      currentUserId: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
    });
  },
} satisfies Omit<AuthContextValue,
  "accounts" | "currentUser" | "effectivePermissions" | "pendingEmail" |
  "pendingIdentifier" | "pendingAuthPurpose" | "pendingTotpIdentifier" |
  "rememberedEmail" | "isHydrated" | "hasPermission"
>;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readStore, initialSnapshot);
  const isHydrated = useSyncExternalStore(emptySubscription, () => true, () => false);
  const currentUser = activeUser(state);
  useEffect(() => {
    syncSessionTenant(currentUser);
  }, [currentUser]);

  const value = useMemo<AuthContextValue>(() => {
    const {
      accounts,
      pendingEmail,
      pendingIdentifier,
      pendingAuthPurpose,
      pendingTotpIdentifier,
      rememberedEmail,
    } = state;
    const effectivePermissions = currentUser ? resolveEffectivePermissions(currentUser) : [];
    return {
      ...actions,
      accounts,
      currentUser,
      effectivePermissions,
      pendingEmail,
      pendingIdentifier,
      pendingAuthPurpose,
      pendingTotpIdentifier,
      rememberedEmail,
      isHydrated,
      hasPermission: (permission) => effectivePermissions.includes(normalizePermission(permission)),
    };
  }, [state, currentUser, isHydrated]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
