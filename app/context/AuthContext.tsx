"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  canAccessProtectedApp,
  customerRegistrationRole,
  isValidEmail,
  normalizePermission,
  resolveEffectivePermissions,
} from "@/app/lib/auth-core";
import type { AccountStatus, Permission, UserAccount, UserRole } from "@/app/lib/auth-types";

export {
  ALL_GRANULAR_PERMISSIONS,
  normalizePermission,
  resolveEffectivePermissions,
  ROLE_PERMISSIONS,
} from "@/app/lib/auth-core";
export type { AccountStatus, Permission, UserAccount, UserRole } from "@/app/lib/auth-types";

export interface RegistrationPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}

export interface AdminCreateAccountPayload extends RegistrationPayload {
  role: UserRole;
  roles?: UserRole[];
  customPermissions?: Permission[];
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirectTo?: string;
  info?: string;
  recoveryCode?: string;
}

interface AuthContextValue {
  accounts: UserAccount[];
  currentUser: UserAccount | null;
  effectivePermissions: Permission[];
  pendingEmail: string | null;
  rememberedEmail: string | null;
  isHydrated: boolean;
  hasPermission: (permission: Permission) => boolean;
  findVehicleOwnerByEmail: (email: string) => {
    id: string;
    email: string;
  } | null;
  login: (email: string, password: string, rememberMe?: boolean) => AuthActionResult;
  registerCustomer: (payload: RegistrationPayload) => AuthActionResult;
  createAccountByAdmin: (payload: AdminCreateAccountPayload) => AuthActionResult;
  updateAccountAccess: (
    accountId: string,
    roles: UserRole[],
    customPermissions: Permission[]
  ) => AuthActionResult;
  verifyEmail: (email: string, code: string) => AuthActionResult;
  resendVerification: (email: string) => AuthActionResult;
  requestPasswordReset: (email: string) => AuthActionResult;
  resetPassword: (email: string, code: string, newPassword: string) => AuthActionResult;
  changePassword: (currentPassword: string, newPassword: string) => AuthActionResult;
  updateAccountStatus: (accountId: string, status: AccountStatus) => AuthActionResult;
  logout: () => void;
}

interface AuthStoreState {
  accounts: UserAccount[];
  currentUserId: string | null;
  pendingEmail: string | null;
  rememberedEmail: string | null;
  verificationCodes: Record<string, string>;
  recoveryRequests: Record<string, string>;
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
    customPermissions: [],
    status,
    emailVerified: status !== "Pending",
    isSeed: true,
  };
}

const LEGACY_STAFF_DEMO = demoAccount({
  id: "USR-DEMO-STAFF", firstName: "Avery", lastName: "Shah",
  email: "staff@accisure.com", phone: "+1 (555) 201-4408",
  role: "Insurance Staff", createdAt: "2026-10-22",
});

const SEED_ACCOUNTS: UserAccount[] = [
  demoAccount({
    id: "USR-1001", firstName: "Maya", lastName: "Lin",
    email: "owner@accisure.com", phone: "+1 (555) 201-4401",
    role: "Vehicle Owner", createdAt: "2026-10-12",
  }),
  demoAccount({
    id: "USR-1002", firstName: "Elena", lastName: "Rostova",
    email: "officer@accisure.com", phone: "+1 (555) 201-4402",
    role: "Insurance Officer", createdAt: "2026-09-18",
  }),
  demoAccount({
    id: "USR-1003", firstName: "Marcus", lastName: "Vance",
    email: "garage@accisure.com", phone: "+1 (555) 201-4403",
    role: "Garage Manager", createdAt: "2026-09-25",
  }),
  demoAccount({
    id: "USR-1004", firstName: "David", lastName: "Kerr",
    email: "admin@accisure.com", phone: "+1 (555) 201-4400",
    role: "System Administrator", createdAt: "2026-08-01",
  }),
  demoAccount({
    id: "USR-1005", firstName: "Nadia", lastName: "Chen",
    email: "assessor@accisure.com", phone: "+1 (555) 201-4405",
    role: "Damage Assessor", createdAt: "2026-10-03",
  }),
  demoAccount({
    id: "USR-1006", firstName: "Liam", lastName: "Grant",
    email: "investigator@accisure.com", phone: "+1 (555) 201-4406",
    role: "Fraud Investigator", createdAt: "2026-10-15",
  }),
  demoAccount({
    id: "USR-1007", firstName: "Priya", lastName: "Nair",
    email: "payments@accisure.com", phone: "+1 (555) 201-4407",
    role: "Payment Administrator", createdAt: "2026-10-20",
  }),
  demoAccount({
    id: "USR-1008", firstName: "Devon", lastName: "Brooks",
    email: "suspended@accisure.com", phone: "+1 (555) 201-4499",
    role: "Vehicle Owner", createdAt: "2026-11-04",
  }, "Suspended"),
  demoAccount({
    id: "USR-1009", firstName: "Sara", lastName: "Nolan",
    email: "pending@accisure.com", phone: "+1 (555) 201-4455",
    role: "Vehicle Owner", createdAt: "2026-11-28",
  }, "Pending"),
  demoAccount({
    id: "USR-1011", firstName: "Abel", lastName: "Tesfaye",
    email: "police@accisure.com", phone: "+1 (555) 201-4410",
    role: "Traffic Police", createdAt: "2026-10-08",
  }),
  LEGACY_STAFF_DEMO,
];

const INITIAL_STORE: AuthStoreState = {
  accounts: SEED_ACCOUNTS,
  currentUserId: null,
  pendingEmail: null,
  rememberedEmail: null,
  verificationCodes: {},
  recoveryRequests: {},
};

const listeners = new Set<() => void>();
let cached: { raw: string; state: AuthStoreState } | undefined;

const emailKey = (email: string) => email.trim().toLowerCase();
const emptySubscription = () => () => {};
const initialSnapshot = () => INITIAL_STORE;
const findAccount = (state: AuthStoreState, key: string) =>
  state.accounts.find(({ email }) => emailKey(email) === key);

function restoreAccounts(saved: UserAccount[]): UserAccount[] {
  const accounts = saved.map((account) => {
    const roles = Array.isArray(account.roles) && account.roles.length ? account.roles : [account.role];
    return {
      ...account,
      role: roles[0],
      roles,
      customPermissions: Array.isArray(account.customPermissions) ? account.customPermissions : [],
    };
  });
  for (const seed of SEED_ACCOUNTS) {
    if (
      !accounts.some(
        ({ id, email }) =>
          id === seed.id || emailKey(email) === emailKey(seed.email)
      )
    ) {
      accounts.push({ ...seed });
    }
  }
  if (!accounts.some(({ id, email }) =>
    id === LEGACY_STAFF_DEMO.id || emailKey(email) === LEGACY_STAFF_DEMO.email
  )) {
    accounts.push({ ...LEGACY_STAFF_DEMO, customPermissions: [] });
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
    const state: AuthStoreState = {
      accounts: Array.isArray(saved.accounts) ? restoreAccounts(saved.accounts) : SEED_ACCOUNTS,
      currentUserId: saved.currentUserId ?? null,
      pendingEmail: saved.pendingEmail ?? null,
      rememberedEmail: saved.rememberedEmail ?? null,
      verificationCodes: saved.verificationCodes ?? {},
      recoveryRequests: saved.recoveryRequests ?? {},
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
  return !!user && user.roles.includes("System Administrator") &&
    resolveEffectivePermissions(user).includes("user:manage");
}

function replaceAccount(state: AuthStoreState, next: UserAccount) {
  return state.accounts.map((account) => account.id === next.id ? next : account);
}

function nextAccountId(accounts: UserAccount[]): string {
  const assignedIds = new Set(accounts.map(({ id }) => id));
  let number = 1001 + accounts.filter(({ id }) => id !== LEGACY_STAFF_DEMO.id).length;
  while (assignedIds.has(`USR-${number}`)) number += 1;
  return `USR-${number}`;
}

function accountProfile(state: AuthStoreState, payload: RegistrationPayload) {
  // Select profile fields explicitly; never copy authorization or policy fields.
  return {
    id: nextAccountId(state.accounts),
    firstName: payload.firstName.trim(),
    middleName: payload.middleName?.trim() || undefined,
    lastName: payload.lastName.trim(),
    email: emailKey(payload.email),
    phone: payload.phone.trim(),
    password: payload.password,
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

const failure = (error: string): AuthActionResult => ({ ok: false, error });
const generateCode = () => String(Math.floor(100000 + Math.random() * 900000));

// Actions read the latest store at call time, before React necessarily rerenders.
const actions = {
  findVehicleOwnerByEmail(email) {
    const account = findAccount(readStore(), emailKey(email));
    if (!account?.roles.includes("Vehicle Owner")) return null;
    return { id: account.id, email: account.email };
  },

  login(email, password, rememberMe = false) {
    const state = readStore();
    const account = findAccount(state, emailKey(email));
    if (!account || account.password !== password) {
      return failure("Invalid email address or password. Please check and retry.");
    }

    const access = canAccessProtectedApp(account);
    if (account.status === "Suspended") {
      writeStore({ ...state, currentUserId: null, pendingEmail: null });
      return failure(`${access.error} Contact a System Administrator.`);
    }
    if (!access.ok) {
      writeStore({ ...state, currentUserId: null, pendingEmail: account.email });
      return {
        ok: false,
        error: "Your account is pending verification before sign-in can complete.",
        redirectTo: access.redirectTo,
      };
    }

    writeStore({
      ...state,
      currentUserId: account.id,
      pendingEmail: null,
      rememberedEmail: rememberMe ? account.email : null,
    });
    return { ok: true, redirectTo: "/dashboard" };
  },

  registerCustomer(payload) {
    const state = readStore();
    const key = emailKey(payload.email);
    if (!isValidEmail(key)) return failure("Enter a valid email address.");
    if (findAccount(state, key)) {
      return failure("An account with this email address already exists. Sign in or recover your password instead.");
    }

    const role = customerRegistrationRole();
    const account: UserAccount = {
      ...accountProfile(state, payload),
      role,
      roles: [role],
      customPermissions: [],
      status: "Pending",
      emailVerified: false,
    };
    const code = generateCode();
    writeStore({
      ...state,
      accounts: [account, ...state.accounts],
      pendingEmail: key,
      verificationCodes: { ...state.verificationCodes, [key]: code },
    });
    return {
      ok: true,
      redirectTo: `/verify-email?email=${encodeURIComponent(key)}&code=${code}`,
      info: "Registration submitted. Confirm your email address to activate your account.",
    };
  },

  createAccountByAdmin(payload) {
    const state = readStore();
    if (!canProvisionAccounts(state)) {
      return failure("Only System Administrators can provision staff or user accounts.");
    }

    const key = emailKey(payload.email);
    if (!isValidEmail(key)) return failure("Enter a valid email address.");
    if (findAccount(state, key)) return failure("An account with this email address already exists.");
    const roles = payload.roles?.length ? [...payload.roles] : [payload.role];
    const account: UserAccount = {
      ...accountProfile(state, payload),
      role: roles[0],
      roles,
      customPermissions: [...(payload.customPermissions ?? [])],
      status: "Active",
      emailVerified: true,
    };
    writeStore({ ...state, accounts: [account, ...state.accounts] });
    return { ok: true, info: `Account provisioned for ${account.email} (${roles.join(", ")}).` };
  },

  updateAccountAccess(accountId, roles, customPermissions) {
    const state = readStore();
    if (!authorized(state, "role:manage", "user:manage")) {
      return failure("You are not authorized to modify user roles or permissions.");
    }
    if (!roles.length) return failure("At least one role must remain assigned to the user.");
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
      return failure("Only System Administrators can grant staff or administrator roles or new custom permissions.");
    }

    writeStore({
      ...state,
      accounts: replaceAccount(state, {
        ...account,
        role: roles[0],
        roles: [...roles],
        customPermissions: [...customPermissions],
      }),
    });
    return { ok: true, info: `Updated roles and permissions for ${accountId}.` };
  },

  verifyEmail(email, code) {
    const state = readStore();
    const key = emailKey(email);
    const account = findAccount(state, key);
    if (!account) return failure("No registered account matches that email address.");
    const codes = { ...state.verificationCodes };
    if (!codes[key] || code.trim() !== codes[key]) {
      return failure("Invalid or expired verification code. Request a fresh verification code and try again.");
    }
    delete codes[key];

    writeStore({
      ...state,
      accounts: replaceAccount(state, {
        ...account,
        emailVerified: true,
        status: account.status === "Suspended" ? "Suspended" : "Active",
      }),
      pendingEmail: state.pendingEmail && emailKey(state.pendingEmail) === key ? null : state.pendingEmail,
      verificationCodes: codes,
    });
    return {
      ok: true,
      info: account.status === "Suspended"
        ? "Email verified successfully. Your account remains suspended."
        : "Email verified successfully. Your account is now active.",
    };
  },

  resendVerification(email) {
    const state = readStore();
    const key = emailKey(email);
    const account = findAccount(state, key);
    if (!account) return failure("No account found for that email address.");

    const code = generateCode();
    writeStore({
      ...state,
      pendingEmail: account.email,
      verificationCodes: { ...state.verificationCodes, [key]: code },
    });
    return { ok: true, recoveryCode: code, info: `A fresh verification code has been sent to ${account.email}.` };
  },

  requestPasswordReset(email) {
    const state = readStore();
    const key = emailKey(email);
    const account = findAccount(state, key);
    if (!account) return failure("No registered account was found with that email address.");
    if (account.status === "Suspended") {
      return failure("Suspended accounts cannot initiate self-service password recovery.");
    }

    const code = generateCode();
    writeStore({
      ...state,
      pendingEmail: account.email,
      recoveryRequests: { ...state.recoveryRequests, [key]: code },
    });
    return { ok: true, recoveryCode: code, info: `Recovery instructions have been sent to ${account.email}.` };
  },

  resetPassword(email, code, newPassword) {
    const state = readStore();
    const key = emailKey(email);
    const account = findAccount(state, key);
    if (!account) return failure("No account found for that email address.");
    if (account.status === "Suspended") {
      return failure("Suspended accounts cannot use self-service password recovery.");
    }
    const requests = { ...state.recoveryRequests };
    if (!requests[key] || code.trim() !== requests[key]) {
      return failure("Invalid or expired recovery code. Please request a new password recovery email.");
    }
    delete requests[key];

    writeStore({
      ...state,
      accounts: replaceAccount(state, { ...account, password: newPassword }),
      recoveryRequests: requests,
    });
    return { ok: true, info: "Password updated successfully. You can now sign in with your new password." };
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
      return failure("Only System Administrators can activate or suspend accounts.");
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
    writeStore({ ...readStore(), currentUserId: null });
  },
} satisfies Omit<AuthContextValue,
  "accounts" | "currentUser" | "effectivePermissions" | "pendingEmail" |
  "rememberedEmail" | "isHydrated" | "hasPermission"
>;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readStore, initialSnapshot);
  const isHydrated = useSyncExternalStore(emptySubscription, () => true, () => false);
  const value = useMemo<AuthContextValue>(() => {
    const { accounts, pendingEmail, rememberedEmail } = state;
    const currentUser = activeUser(state);
    const effectivePermissions = currentUser ? resolveEffectivePermissions(currentUser) : [];
    return {
      ...actions,
      accounts,
      currentUser,
      effectivePermissions,
      pendingEmail,
      rememberedEmail,
      isHydrated,
      hasPermission: (permission) => effectivePermissions.includes(normalizePermission(permission)),
    };
  }, [state, isHydrated]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
