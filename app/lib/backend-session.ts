import { ALL_GRANULAR_PERMISSIONS } from "@/app/lib/auth-core";
import type { Permission, UserRole } from "@/app/lib/auth-types";
import type { AuthPortal, TokenPair } from "@/app/lib/backend-auth";

const TOKEN_KEY = "accisure_backend_tokens_v1";
const MFA_KEY = "accisure_backend_mfa_v1";

/** Fired on `window` when the signed-in backend user or portal changes. */
export const BACKEND_SESSION_EVENT = "accisure:backend-session";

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
  garageSupplierId?: string | null;
  rsifsOrganizationId?: string | null;
  permissions: string[];
  companyName?: string;
  contactPersonName?: string;
  firstName?: string;
  lastName?: string;
  mustChangePassword?: boolean;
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

function sessionIdentity(
  session: Pick<BackendTokenSession, "accessToken" | "portal"> | null
): string | null {
  if (!session) return null;
  return `${session.portal}:${decodeAccessToken(session.accessToken)?.sub ?? ""}`;
}

function announceSessionChange(): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  window.dispatchEvent(new Event(BACKEND_SESSION_EVENT));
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
  const before = sessionIdentity(loadBackendTokens());
  primary.setItem(TOKEN_KEY, JSON.stringify(payload));
  const other =
    rememberMe && typeof window !== "undefined"
      ? window.sessionStorage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  other?.removeItem(TOKEN_KEY);
  if (sessionIdentity(payload) !== before) announceSessionChange();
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

/** True when the tokens live in localStorage ("remember me"). */
export function backendTokensRemembered(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage?.getItem(TOKEN_KEY) != null;
}

export function clearBackendTokens(): void {
  const hadSession = loadBackendTokens() !== null;
  for (const store of bothStorages()) {
    store.removeItem(TOKEN_KEY);
  }
  if (hadSession) announceSessionChange();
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

const NEST_ROLE_TO_FRONTEND: Record<string, UserRole> = {
  PLATFORM_ADMIN: "Platform Administrator",
  COMPANY_ADMIN: "Management",
  COMPANY_STAFF: "Insurance Officer",
  INSURANCE_OFFICER: "Insurance Officer",
  UNDERWRITER: "Underwriter",
  SURVEYOR: "Surveyor",
  CLAIMS_FRAUD_INVESTIGATOR: "Claims Fraud Investigator",
  PAYMENT_ADMINISTRATOR: "Payment Administrator",
  SETTLEMENT_APPROVER: "Settlement Approver",
  CUSTOMER_SERVICE: "Customer Service",
  AUDITOR: "Auditor",
  MANAGEMENT: "Management",
  VEHICLE_OWNER: "Vehicle Owner",
  RECOVERY_OFFICER: "Recovery Officer",
  TENDER_OFFICER: "Tender Officer",
  POLICE_ADMIN: "Traffic Police Admin",
  TRAFFIC_POLICE: "Traffic Police",
  ACCIDENT_INVESTIGATOR: "Accident Investigator",
  ASSESSOR_ADMIN: "Assessor Firm Admin",
  INDEPENDENT_ASSESSOR: "Independent Assessor",
  GARAGE_MANAGER: "Garage Manager",
  GARAGE_TENDER_OFFICER: "Garage Tender Officer",
  GARAGE_OPERATIONS_OFFICER: "Garage Operations Officer",
  GARAGE_FINANCE_OFFICER: "Garage Finance Officer",
  SALVAGE_BUYER: "Salvage Buyer",
  RSIFS_ADMIN: "RSIFS Administrator",
  RSIFS_CLAIMS_OFFICER: "RSIFS Claims Officer",
  RSIFS_ASSESSOR: "RSIFS Assessor",
  RSIFS_COMMITTEE_APPROVER: "RSIFS Committee Approver",
  RSIFS_PAYMENT_OFFICER: "RSIFS Payment Officer",
  RSIFS_AUDITOR: "RSIFS Auditor",
};

/** Map Nest Prisma roles → frontend display roles used by navigation. */
export function mapNestRolesToFrontend(roles: string[]): UserRole[] {
  const mapped = [
    ...new Set(roles.flatMap((role) => NEST_ROLE_TO_FRONTEND[role] ?? [])),
  ];
  return mapped.length > 0 ? mapped : ["Insurance Officer"];
}

/** Server permissions the UI understands, plus the screens they unlock. */
export function frontendPermissionsFromClaims(
  claims: NestAccessClaims
): Permission[] {
  const known = new Set<string>(ALL_GRANULAR_PERMISSIONS);
  const permissions = (claims.permissions ?? []).filter(
    (permission): permission is Permission => known.has(permission)
  );
  const add = (permission: Permission) => {
    if (!permissions.includes(permission)) permissions.push(permission);
  };
  if (claims.permissions?.includes("company.users.write")) add("user:manage");
  if (
    permissions.includes("premium-rule:manage") ||
    permissions.includes("premium-rule:approve")
  ) {
    add("premium-rule:view");
  }
  if (
    permissions.includes("settlement:view") ||
    permissions.includes("settlement:create") ||
    permissions.includes("settlement:approve") ||
    permissions.includes("payment:process")
  ) {
    add("payment:view");
    add("settlement:view");
  }
  if (
    [
      "recovery:create",
      "recovery:notice",
      "recovery:collect",
      "recovery:write_off",
      "recovery:close",
    ].some((permission) => permissions.includes(permission as Permission))
  ) {
    add("recovery:manage");
  }
  if (permissions.includes("tender:create")) add("tender:view");
  if (permissions.includes("tender:bid")) add("tender:view");
  return permissions;
}

export function redirectForBackendPortal(
  portal: AuthPortal,
  frontendRoles: UserRole[]
): string {
  if (portal === "PLATFORM") return "/platform";
  if (portal === "GARAGE") return "/garage";
  if (portal === "BUYER") return "/buyer";
  if (portal === "CUSTOMER") return "/portal";
  if (portal === "RSIFS") return "/rsifs";
  if (portal === "POLICE") return "/police";
  if (portal === "ASSESSOR") return "/assessor";
  if (frontendRoles.includes("Management")) return "/dashboard";
  return "/dashboard";
}
