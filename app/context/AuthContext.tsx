"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

export type UserRole =
  | "Vehicle Owner"
  | "System Administrator"
  | "Insurance Staff"
  | "Garage Manager";

export type AccountStatus = "Active" | "Pending" | "Suspended";

export type Permission =
  | "view:dashboard"
  | "view:claims"
  | "create:claim"
  | "review:claims"
  | "manage:repairs"
  | "manage:users"
  | "change:password";

export interface UserAccount {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
}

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
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirectTo?: string;
  info?: string;
  recoveryCode?: string;
}

interface AuthStoreState {
  accounts: UserAccount[];
  currentUserId: string | null;
  pendingEmail: string | null;
  rememberedEmail: string | null;
  verificationCodes: Record<string, string>;
  recoveryRequests: Record<string, string>;
}

function generateSixDigitCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const STORAGE_KEY = "accisure_auth_store_v1";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  "Vehicle Owner": [
    "view:dashboard",
    "view:claims",
    "create:claim",
    "change:password",
  ],
  "Insurance Staff": [
    "view:dashboard",
    "view:claims",
    "review:claims",
    "change:password",
  ],
  "Garage Manager": [
    "view:dashboard",
    "view:claims",
    "manage:repairs",
    "change:password",
  ],
  "System Administrator": [
    "view:dashboard",
    "view:claims",
    "create:claim",
    "review:claims",
    "manage:repairs",
    "manage:users",
    "change:password",
  ],
};

const SEED_ACCOUNTS: UserAccount[] = [
  {
    id: "USR-1001",
    firstName: "Maya",
    lastName: "Lin",
    email: "owner@accisure.com",
    phone: "+1 (555) 201-4401",
    password: "Password123!",
    role: "Vehicle Owner",
    status: "Active",
    emailVerified: true,
    createdAt: "2026-10-12",
  },
  {
    id: "USR-1002",
    firstName: "Elena",
    lastName: "Rostova",
    email: "staff@accisure.com",
    phone: "+1 (555) 201-4402",
    password: "Password123!",
    role: "Insurance Staff",
    status: "Active",
    emailVerified: true,
    createdAt: "2026-09-18",
  },
  {
    id: "USR-1003",
    firstName: "Marcus",
    lastName: "Vance",
    email: "garage@accisure.com",
    phone: "+1 (555) 201-4403",
    password: "Password123!",
    role: "Garage Manager",
    status: "Active",
    emailVerified: true,
    createdAt: "2026-09-25",
  },
  {
    id: "USR-1004",
    firstName: "David",
    lastName: "Kerr",
    email: "admin@accisure.com",
    phone: "+1 (555) 201-4400",
    password: "Password123!",
    role: "System Administrator",
    status: "Active",
    emailVerified: true,
    createdAt: "2026-08-01",
  },
  {
    id: "USR-1005",
    firstName: "Devon",
    lastName: "Brooks",
    email: "suspended@accisure.com",
    phone: "+1 (555) 201-4499",
    password: "Password123!",
    role: "Vehicle Owner",
    status: "Suspended",
    emailVerified: true,
    createdAt: "2026-11-04",
  },
  {
    id: "USR-1006",
    firstName: "Sara",
    lastName: "Nolan",
    email: "pending@accisure.com",
    phone: "+1 (555) 201-4455",
    password: "Password123!",
    role: "Vehicle Owner",
    status: "Pending",
    emailVerified: false,
    createdAt: "2026-11-28",
  },
];

const SERVER_SNAPSHOT: AuthStoreState = {
  accounts: SEED_ACCOUNTS,
  currentUserId: null,
  pendingEmail: null,
  rememberedEmail: null,
  verificationCodes: {},
  recoveryRequests: {},
};

let cachedRaw: string | null = null;
let cachedParsed: AuthStoreState = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readStore(): AuthStoreState {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SERVER_SNAPSHOT;
    if (raw === cachedRaw) return cachedParsed;
    const parsed = JSON.parse(raw) as AuthStoreState;
    cachedRaw = raw;
    cachedParsed = {
      accounts: Array.isArray(parsed.accounts)
        ? parsed.accounts
        : SEED_ACCOUNTS,
      currentUserId: parsed.currentUserId ?? null,
      pendingEmail: parsed.pendingEmail ?? null,
      rememberedEmail: parsed.rememberedEmail ?? null,
      verificationCodes: parsed.verificationCodes ?? {},
      recoveryRequests: parsed.recoveryRequests ?? {},
    };
    return cachedParsed;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

function writeStore(next: AuthStoreState) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedParsed = next;
  window.localStorage.setItem(STORAGE_KEY, serialized);
  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

interface AuthContextValue {
  accounts: UserAccount[];
  currentUser: UserAccount | null;
  pendingEmail: string | null;
  rememberedEmail: string | null;
  isHydrated: boolean;
  hasPermission: (permission: Permission) => boolean;
  login: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => AuthActionResult;
  registerCustomer: (payload: RegistrationPayload) => AuthActionResult;
  createAccountByAdmin: (payload: AdminCreateAccountPayload) => AuthActionResult;
  verifyEmail: (email: string, code: string) => AuthActionResult;
  resendVerification: (email: string) => AuthActionResult;
  requestPasswordReset: (email: string) => AuthActionResult;
  resetPassword: (
    email: string,
    code: string,
    newPassword: string
  ) => AuthActionResult;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => AuthActionResult;
  updateAccountStatus: (
    accountId: string,
    status: AccountStatus
  ) => AuthActionResult;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const subscribeHydration = () => () => {};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(
    subscribe,
    readStore,
    () => SERVER_SNAPSHOT
  );
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  const currentUser = useMemo(() => {
    if (!state.currentUserId) return null;
    const found = state.accounts.find((a) => a.id === state.currentUserId);
    if (!found || found.status === "Suspended") return null;
    return found;
  }, [state.accounts, state.currentUserId]);

  const hasPermission = useCallback(
    (permission: Permission) => {
      if (!currentUser || currentUser.status !== "Active") return false;
      return ROLE_PERMISSIONS[currentUser.role].includes(permission);
    },
    [currentUser]
  );

  const login = useCallback(
    (
      email: string,
      password: string,
      rememberMe = false
    ): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase();
      const account = state.accounts.find(
        (a) => a.email.toLowerCase() === normalizedEmail
      );

      if (!account || account.password !== password) {
        return {
          ok: false,
          error: "Invalid email address or password. Please check and retry.",
        };
      }

      if (account.status === "Suspended") {
        return {
          ok: false,
          error:
            "This account has been suspended and cannot access the application. Contact a System Administrator.",
        };
      }

      if (!account.emailVerified || account.status === "Pending") {
        writeStore({
          ...state,
          currentUserId: null,
          pendingEmail: account.email,
        });
        return {
          ok: false,
          error:
            "Your account is pending verification before sign-in can complete.",
          redirectTo: account.emailVerified
            ? "/account-pending"
            : "/verify-email",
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
    [state]
  );

  const registerCustomer = useCallback(
    (payload: RegistrationPayload): AuthActionResult => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const duplicate = state.accounts.some(
        (a) => a.email.toLowerCase() === normalizedEmail
      );

      if (duplicate) {
        return {
          ok: false,
          error:
            "An account with this email address already exists. Sign in or recover your password instead.",
        };
      }

      const verificationCode = generateSixDigitCode();
      const nextAccount: UserAccount = {
        id: `USR-${1001 + state.accounts.length}`,
        firstName: payload.firstName.trim(),
        middleName: payload.middleName?.trim() || undefined,
        lastName: payload.lastName.trim(),
        email: normalizedEmail,
        phone: payload.phone.trim(),
        password: payload.password,
        // Public registration always creates a Vehicle Owner account (ACC-AUTH-FR-008).
        role: "Vehicle Owner",
        status: "Pending",
        emailVerified: false,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      writeStore({
        ...state,
        accounts: [nextAccount, ...state.accounts],
        pendingEmail: nextAccount.email,
        verificationCodes: {
          ...state.verificationCodes,
          [nextAccount.email]: verificationCode,
        },
      });

      return {
        ok: true,
        redirectTo: `/verify-email?email=${encodeURIComponent(
          nextAccount.email
        )}&code=${encodeURIComponent(verificationCode)}`,
        info: "Registration submitted. Confirm your email address to activate your account.",
      };
    },
    [state]
  );

  const createAccountByAdmin = useCallback(
    (payload: AdminCreateAccountPayload): AuthActionResult => {
      if (!hasPermission("manage:users")) {
        return {
          ok: false,
          error: "Only System Administrators can provision staff or user accounts.",
        };
      }
      const normalizedEmail = payload.email.trim().toLowerCase();
      const duplicate = state.accounts.some(
        (a) => a.email.toLowerCase() === normalizedEmail
      );
      if (duplicate) {
        return {
          ok: false,
          error: "An account with this email address already exists.",
        };
      }
      const nextAccount: UserAccount = {
        id: `USR-${1001 + state.accounts.length}`,
        firstName: payload.firstName.trim(),
        middleName: payload.middleName?.trim() || undefined,
        lastName: payload.lastName.trim(),
        email: normalizedEmail,
        phone: payload.phone.trim(),
        password: payload.password,
        role: payload.role,
        status: "Active",
        emailVerified: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      writeStore({
        ...state,
        accounts: [nextAccount, ...state.accounts],
      });
      return {
        ok: true,
        info: `${payload.role} account created for ${nextAccount.email}.`,
      };
    },
    [hasPermission, state]
  );

  const verifyEmail = useCallback(
    (email: string, code: string): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase();
      const account = state.accounts.find(
        (a) => a.email.toLowerCase() === normalizedEmail
      );

      if (!account) {
        return {
          ok: false,
          error: "No registered account matches that email address.",
        };
      }

      const expectedCode = state.verificationCodes[normalizedEmail];
      if (!expectedCode || code.trim() !== expectedCode) {
        return {
          ok: false,
          error:
            "Invalid or expired verification code. Request a fresh verification code and try again.",
        };
      }

      const updatedAccounts = state.accounts.map((a) =>
        a.id === account.id
          ? {
              ...a,
              emailVerified: true,
              status: a.status === "Suspended" ? "Suspended" : ("Active" as AccountStatus),
            }
          : a
      );

      const nextVerificationCodes = { ...state.verificationCodes };
      delete nextVerificationCodes[normalizedEmail];

      writeStore({
        ...state,
        accounts: updatedAccounts,
        pendingEmail: null,
        verificationCodes: nextVerificationCodes,
      });

      return {
        ok: true,
        info: "Email verified successfully. Your Vehicle Owner account is now active.",
      };
    },
    [state]
  );

  const resendVerification = useCallback(
    (email: string): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase();
      const account = state.accounts.find(
        (a) => a.email.toLowerCase() === normalizedEmail
      );
      if (!account) {
        return {
          ok: false,
          error: "No account found for that email address.",
        };
      }
      const nextCode = generateSixDigitCode();
      writeStore({
        ...state,
        pendingEmail: account.email,
        verificationCodes: {
          ...state.verificationCodes,
          [account.email]: nextCode,
        },
      });
      return {
        ok: true,
        recoveryCode: nextCode,
        info: `A fresh verification code has been sent to ${account.email}.`,
      };
    },
    [state]
  );

  const requestPasswordReset = useCallback(
    (email: string): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase();
      const account = state.accounts.find(
        (a) => a.email.toLowerCase() === normalizedEmail
      );
      if (!account) {
        return {
          ok: false,
          error: "No registered account was found with that email address.",
        };
      }
      if (account.status === "Suspended") {
        return {
          ok: false,
          error:
            "Suspended accounts cannot initiate self-service password recovery.",
        };
      }

      const code = generateSixDigitCode();
      writeStore({
        ...state,
        pendingEmail: account.email,
        recoveryRequests: {
          ...state.recoveryRequests,
          [account.email]: code,
        },
      });

      return {
        ok: true,
        recoveryCode: code,
        info: `Recovery instructions have been sent to ${account.email}.`,
      };
    },
    [state]
  );

  const resetPassword = useCallback(
    (email: string, code: string, newPassword: string): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase();
      const expectedCode = state.recoveryRequests[normalizedEmail];

      const account = state.accounts.find(
        (a) => a.email.toLowerCase() === normalizedEmail
      );
      if (!account) {
        return {
          ok: false,
          error: "No account found for that email address.",
        };
      }

      if (!expectedCode || code.trim() !== expectedCode) {
        return {
          ok: false,
          error:
            "Invalid or expired recovery code. Please request a new password recovery email.",
        };
      }

      const nextRequests = { ...state.recoveryRequests };
      delete nextRequests[normalizedEmail];

      writeStore({
        ...state,
        accounts: state.accounts.map((a) =>
          a.id === account.id ? { ...a, password: newPassword } : a
        ),
        recoveryRequests: nextRequests,
      });

      return {
        ok: true,
        info: "Password updated successfully. You can now sign in with your new password.",
      };
    },
    [state]
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string): AuthActionResult => {
      if (!currentUser) {
        return { ok: false, error: "You must be signed in to change password." };
      }
      if (currentUser.password !== currentPassword) {
        return { ok: false, error: "Current password is incorrect." };
      }
      writeStore({
        ...state,
        accounts: state.accounts.map((a) =>
          a.id === currentUser.id ? { ...a, password: newPassword } : a
        ),
      });
      return { ok: true, info: "Your password has been updated." };
    },
    [currentUser, state]
  );

  const updateAccountStatus = useCallback(
    (accountId: string, status: AccountStatus): AuthActionResult => {
      if (!hasPermission("manage:users")) {
        return {
          ok: false,
          error: "Only System Administrators can activate or suspend accounts.",
        };
      }
      const nextCurrentId =
        state.currentUserId === accountId && status === "Suspended"
          ? null
          : state.currentUserId;

      writeStore({
        ...state,
        currentUserId: nextCurrentId,
        accounts: state.accounts.map((a) =>
          a.id === accountId ? { ...a, status } : a
        ),
      });

      return {
        ok: true,
        info: `Account ${accountId} status changed to ${status}.`,
      };
    },
    [hasPermission, state]
  );

  const logout = useCallback(() => {
    writeStore({
      ...state,
      currentUserId: null,
    });
  }, [state]);

  const value = useMemo<AuthContextValue>(
    () => ({
      accounts: state.accounts,
      currentUser,
      pendingEmail: state.pendingEmail,
      rememberedEmail: state.rememberedEmail,
      isHydrated,
      hasPermission,
      login,
      registerCustomer,
      createAccountByAdmin,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      resetPassword,
      changePassword,
      updateAccountStatus,
      logout,
    }),
    [
      state.accounts,
      state.pendingEmail,
      state.rememberedEmail,
      isHydrated,
      currentUser,
      hasPermission,
      login,
      registerCustomer,
      createAccountByAdmin,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      resetPassword,
      changePassword,
      updateAccountStatus,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
