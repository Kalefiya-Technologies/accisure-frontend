import type { UserRole } from "@/app/lib/auth-types";
import type { AuthPortal, TokenPair } from "@/app/lib/backend-auth";

const TOKEN_KEY = "accisure_backend_tokens_v1";
const MFA_KEY = "accisure_backend_mfa_v1";

export type BackendTokenSession = TokenPair & {
  portal: AuthPortal;
  savedAt: number;
};

export type BackendMfaChallenge = {
  mfaToken: string;
  portal: AuthPortal;
  email: string;
  rememberMe: boolean;
};

export type NestAccessClaims = {
  sub: string;
  portal: AuthPortal;
  roles: string[];
  insurerId: string | null;
  permissions: string[];
  exp?: number;
  iat?: number;
};

function storage(rememberMe: boolean): Storage | null {
  if (typeof window === "undefined") return null;
  return rememberMe ? window.localStorage : window.sessionStorage;
}

function bothStorages(): Storage[] {
  if (typeof window === "undefined") return [];
  return [window.sessionStorage, window.localStorage].filter(
    (store): store is Storage =>
      Boolean(store) && typeof store.getItem === "function"
  );
}

export function saveBackendTokens(
  tokens: TokenPair,
  portal: AuthPortal,
  rememberMe: boolean
): void {
  const payload: BackendTokenSession = {
    ...tokens,
    portal,
    savedAt: Date.now(),
  };
  const primary = storage(rememberMe);
  if (!primary) return;
  primary.setItem(TOKEN_KEY, JSON.stringify(payload));
  const other =
    rememberMe && typeof window !== "undefined"
      ? window.sessionStorage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  other?.removeItem(TOKEN_KEY);
}

export function loadBackendTokens(): BackendTokenSession | null {
  if (typeof window === "undefined") return null;
  for (const store of bothStorages()) {
    const raw = store.getItem(TOKEN_KEY);
    if (!raw) continue;
    try {
      return JSON.parse(raw) as BackendTokenSession;
    } catch {
      store.removeItem(TOKEN_KEY);
    }
  }
  return null;
}

export function clearBackendTokens(): void {
  for (const store of bothStorages()) {
    store.removeItem(TOKEN_KEY);
  }
}

export function saveBackendMfaChallenge(challenge: BackendMfaChallenge): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(MFA_KEY, JSON.stringify(challenge));
}

export function loadBackendMfaChallenge(): BackendMfaChallenge | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(MFA_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BackendMfaChallenge;
  } catch {
    window.sessionStorage.removeItem(MFA_KEY);
    return null;
  }
}

export function clearBackendMfaChallenge(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(MFA_KEY);
}

export function decodeAccessToken(accessToken: string): NestAccessClaims | null {
  const parts = accessToken.split(".");
  if (parts.length < 2) return null;
  try {
    const json = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json) as NestAccessClaims;
    if (!payload?.sub || !payload.portal) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Map Nest Prisma roles → frontend display roles used by navigation. */
export function mapNestRolesToFrontend(roles: string[]): UserRole[] {
  const mapped: UserRole[] = [];
  for (const role of roles) {
    switch (role) {
      case "PLATFORM_ADMIN":
        mapped.push("Platform Administrator");
        break;
      case "COMPANY_ADMIN":
        mapped.push("Management");
        break;
      case "COMPANY_STAFF":
        mapped.push("Insurance Officer");
        break;
      default:
        break;
    }
  }
  return mapped.length > 0 ? mapped : ["Insurance Officer"];
}

export function redirectForBackendPortal(
  portal: AuthPortal,
  frontendRoles: UserRole[]
): string {
  if (portal === "PLATFORM") return "/platform";
  if (frontendRoles.includes("Management")) return "/dashboard";
  return "/dashboard";
}
