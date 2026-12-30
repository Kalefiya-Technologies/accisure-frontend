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
import {
  isBackendAuthConfigured,
  type AuthPortal,
  type TokenPair,
} from "@/app/lib/backend-auth";
import {
  applyCompanyAccessClaims,
  isContactPersonOverlay,
  isPlaceholderPersonName,
  sessionPersonName,
} from "@/app/lib/company-workspace-display";
import {
  BACKEND_SESSION_EVENT,
  clearBackendMfaChallenge,
  clearBackendTokens,
  decodeAccessToken,
  frontendPermissionsFromClaims,
  loadBackendTokens,
  mapNestRolesToFrontend,
  redirectForBackendPortal,
  saveBackendMfaChallenge,
  saveBackendTokens,
} from "@/app/lib/backend-session";
import { refreshBackendSession } from "@/app/lib/nest-fetch";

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
  /** Persist Nest JWT session into the local auth store so existing shells/guards work. */
  establishBackendSession: (
    tokens: TokenPair,
    email: string,
    rememberMe?: boolean
  ) => AuthActionResult;
  /** Hold Nest MFA challenge and point the UI at the TOTP step. */
  beginBackendTotpChallenge: (input: {
    mfaToken: string;
    portal: AuthPortal;
    email: string;
    rememberMe?: boolean;
  }) => AuthActionResult;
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

const STORAGE_KEY = "accisure_auth_store_v9";
/** Legacy demo insurer id kept only for migrating old local sessions. */
const DEMO_INSURER_ID = "insurer-demo-001";

/** Former mock-only accounts (never used for Nest JWT sessions). */
const LEGACY_DEMO_EMAILS = new Set([
  "officer@accisure.com",
  "garage@accisure.com",
  "surveyor@accisure.com",
  "investigator@accisure.com",
  "underwriter@accisure.com",
  "payments@accisure.com",
  "support@accisure.com",
  "owner@accisure.com",
  "staff@accisure.com",
  "suspended@accisure.com",
  "pending@accisure.com",
]);

/** No bootstrap mock users — sign-in is Nest/Postgres only. */
const SEED_ACCOUNTS: UserAccount[] = [];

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
  if (role === "Damage Assessor") return "Surveyor";
  if (role === "Fraud Investigator") return "Claims Fraud Investigator";
  return migrateLegacyPlatformRole(role);
}

function isRemovedStaffDemo(account: {
  id: string;
  email: string;
  isSeed?: boolean;
  password?: string;
}) {
  // Keep Nest-backed sessions (UUID ids, no isSeed). Only drop old local mock seeds.
  if (account.isSeed === true) return true;
  if (account.id === "USR-DEMO-STAFF") return true;
  if (account.id.startsWith("USR-")) {
    return LEGACY_DEMO_EMAILS.has(emailKey(account.email));
  }
  return false;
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
    const seedMatch = SEED_ACCOUNTS.find(
      (seed) => seed.id === account.id || emailKey(seed.email) === emailKey(account.email)
    );
    const insurerId =
      account.insurerId ??
      seedMatch?.insurerId ??
      (roles.some((role) => isInsurerWorkspaceRole(role))
        ? DEMO_INSURER_ID
        : undefined);
    // Bootstrap demos always keep the documented password and Active access.
    if (seedMatch) {
      return [{
        ...seedMatch,
        ...account,
        id: seedMatch.id,
        email: seedMatch.email,
        phone: seedMatch.phone,
        firstName: seedMatch.firstName,
        lastName: seedMatch.lastName,
        password: seedMatch.password,
        role: seedMatch.role,
        roles: seedMatch.roles,
        status: "Active",
        emailVerified: true,
        phoneVerified: true,
        isSeed: true,
        ...(seedMatch.insurerId || insurerId
          ? { insurerId: seedMatch.insurerId ?? insurerId }
          : {}),
        customPermissions: platformOnly
          ? customPermissions.filter((permission) => allowedPlatform.has(permission))
          : customPermissions,
      }];
    }
    return [{
      ...account,
      isSeed: account.isSeed,
      role: roles[0],
      roles,
      ...(insurerId ? { insurerId } : {}),
      customPermissions: platformOnly
        ? customPermissions.filter((permission) => allowedPlatform.has(permission))
        : customPermissions,
    }];
  });
  for (const seed of SEED_ACCOUNTS) {
    const present = accounts.some(
      (account) =>
        account.id === seed.id || emailKey(account.email) === emailKey(seed.email)
    );
    if (!present) accounts.push(seed);
  }
  return accounts;
}

function readLegacyAuthRaw(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(STORAGE_KEY) ??
    window.localStorage.getItem("accisure_auth_store_v8") ??
    window.localStorage.getItem("accisure_auth_store_v7") ??
    window.localStorage.getItem("accisure_auth_store_v6")
  );
}

function readStore(): AuthStoreState {
  if (typeof window === "undefined") return INITIAL_STORE;
  try {
    const raw = readLegacyAuthRaw();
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
      // Drop lockouts so bootstrap demos remain usable after failed attempts.
      loginAttempts: {},
    };
    cached = { raw, state };
    // Persist healed session (demo accounts stripped) into the current store key.
    if (typeof window !== "undefined") {
      const healed = JSON.stringify(state);
      if (window.localStorage.getItem(STORAGE_KEY) !== healed) {
        window.localStorage.setItem(STORAGE_KEY, healed);
        cached = { raw: healed, state };
      }
    }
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
  const onBackendSession = () => listener();
  listeners.add(listener);
  window.addEventListener?.("storage", onStorage);
  window.addEventListener?.(BACKEND_SESSION_EVENT, onBackendSession);
  return () => {
    listeners.delete(listener);
    window.removeEventListener?.("storage", onStorage);
    window.removeEventListener?.(BACKEND_SESSION_EVENT, onBackendSession);
  };
}

function activeUser(state: AuthStoreState): UserAccount | null {
  const user = state.accounts.find(({ id }) => id === state.currentUserId);
  if (!user || !canAccessProtectedApp(user).ok) return null;
  if (isBackendAuthConfigured()) {
    const session = loadBackendTokens();
    const claims = decodeAccessToken(session?.accessToken ?? "");
    if (!session || !claims || claims.sub !== user.id) return null;
  }
  return applyCompanyAccessClaims(
    user,
    decodeAccessToken(loadBackendTokens()?.accessToken ?? "")
  );
}

/** Pull company legal name and signed-in person name onto the stored session without signing in again. */
export async function syncCompanyWorkspaceIdentity(): Promise<boolean> {
  if (typeof window === "undefined" || !isBackendAuthConfigured()) return false;
  const session = loadBackendTokens();
  if (!session || session.portal !== "COMPANY") return false;

  let claims = decodeAccessToken(session.accessToken);
  const state = readStore();
  const account =
    state.accounts.find((row) => row.id === claims?.sub) ??
    (state.currentUserId
      ? state.accounts.find((row) => row.id === state.currentUserId)
      : undefined);
  if (!account) return false;

  const needsCompanyName = !claims?.companyName?.trim();
  const needsOwnName =
    !claims?.firstName?.trim() &&
    isContactPersonOverlay(account, claims?.contactPersonName);
  if (needsCompanyName || needsOwnName) {
    const accessToken = await refreshBackendSession();
    if (!accessToken) return false;
    claims = decodeAccessToken(accessToken);
  }
  if (!claims) return false;

  const next = applyCompanyAccessClaims(account, claims);
  if (next === account) return Boolean(next.companyLegalName);
  writeStore({ ...state, accounts: replaceAccount(state, next) });
  return true;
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
  _state: AuthStoreState,
  _attemptKey: string,
  _now: number
): { locked: boolean; lockedUntil: string | null; remainingSeconds: number } {
  // Failed-attempt lockout moves to the backend later. Do not block sign-in here.
  return { locked: false, lockedUntil: null, remainingSeconds: 0 };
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
  _now: number,
  baseError: string
): { nextAttempts: Record<string, LoginAttemptState>; result: AuthActionResult } {
  return {
    nextAttempts: clearAttemptsMap(state.loginAttempts, attemptKey),
    result: failure(baseError),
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

  login(_identifier, _password, _rememberMe = false) {
    return {
      ok: false,
      error: "Sign in requires the AcciSure API. Use platform or company login against the backend.",
    };
  },

  establishBackendSession(tokens, email, rememberMe = false) {
    const claims = decodeAccessToken(tokens.accessToken);
    if (!claims) {
      return { ok: false, error: "Invalid access token from server." };
    }

    const frontendRoles = mapNestRolesToFrontend(claims.roles ?? []);
    const primaryRole = frontendRoles[0] ?? ("Insurance Officer" as UserRole);
    const emailNormalized = emailKey(email);
    const state = readStore();
    const existing = state.accounts.find(
      (account) => account.id === claims.sub || emailKey(account.email) === emailNormalized
    );

    const person = sessionPersonName(
      existing ?? { firstName: "", lastName: "" },
      claims
    );
    const companyLegalName =
      claims.companyName?.trim() || existing?.companyLegalName?.trim() || undefined;
    const firstName =
      claims.portal === "PLATFORM" && isPlaceholderPersonName(person.firstName)
        ? "Platform"
        : person.firstName;
    const lastName =
      claims.portal === "PLATFORM" && !person.lastName.trim()
        ? "Admin"
        : person.lastName;

    const account: UserAccount = {
      id: claims.sub,
      firstName,
      lastName,
      email: emailNormalized,
      phone: existing?.phone ?? "",
      password: "",
      role: primaryRole,
      roles: frontendRoles,
      customPermissions: frontendPermissionsFromClaims(claims),
      insurerId: claims.insurerId ?? undefined,
      companyLegalName,
      status: "Active",
      emailVerified: true,
      phoneVerified: true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      isSeed: false,
    };

    saveBackendTokens(tokens, claims.portal, rememberMe);
    clearBackendMfaChallenge();

    writeStore({
      ...state,
      accounts: [
        ...state.accounts.filter(
          (row) => row.id !== account.id && emailKey(row.email) !== emailNormalized
        ),
        account,
      ],
      currentUserId: account.id,
      pendingEmail: null,
      pendingIdentifier: null,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: null,
      rememberedEmail: rememberMe ? emailNormalized : null,
    });

    return {
      ok: true,
      redirectTo: claims.mustChangePassword
        ? "/change-password"
        : redirectForBackendPortal(claims.portal, frontendRoles),
    };
  },

  beginBackendTotpChallenge({ mfaToken, portal, email, rememberMe = false }) {
    const emailNormalized = emailKey(email);
    const state = readStore();
    saveBackendMfaChallenge({
      mfaToken,
      portal,
      email: emailNormalized,
      rememberMe,
    });
    writeStore({
      ...state,
      currentUserId: null,
      pendingEmail: emailNormalized,
      pendingIdentifier: emailNormalized,
      pendingAuthPurpose: null,
      pendingTotpUserId: null,
      pendingTotpIdentifier: emailNormalized,
      rememberedEmail: rememberMe ? emailNormalized : state.rememberedEmail,
    });
    return {
      ok: false,
      requiresTotp: true,
      redirectTo: `/verify-otp?identifier=${encodeURIComponent(emailNormalized)}&purpose=login`,
      info: "Enter the 6-digit code from your authenticator app.",
    };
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
    clearBackendMfaChallenge();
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
    clearBackendTokens();
    clearBackendMfaChallenge();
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
  useEffect(() => {
    if (!isHydrated) return;
    void syncCompanyWorkspaceIdentity();
  }, [isHydrated]);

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
