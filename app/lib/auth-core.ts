import type {
  Permission,
  UserAccount,
  UserRole,
} from "./auth-types";

export type {
  AccountStatus,
  Permission,
  UserAccount,
  UserRole,
} from "./auth-types";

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
    "assessment:view",
    "assessment:review",
    "notification:view",
    "report:view",
    "profile:password",
  ],
  "Fraud Investigator": [
    "dashboard:view",
    "accident:view",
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
    "profile:password",
    "police:view",
    "police:refer",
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

export function customerRegistrationRole(): "Vehicle Owner" {
  return "Vehicle Owner";
}

export function canAccessProtectedApp(account: {
  status: "Active" | "Pending" | "Suspended";
  emailVerified: boolean;
}): { ok: boolean; redirectTo?: string; error?: string } {
  if (account.status === "Suspended") {
    return {
      ok: false,
      redirectTo: "/login",
      error:
        "This account has been suspended and cannot access the application.",
    };
  }
  if (!account.emailVerified) {
    return { ok: false, redirectTo: "/verify-email" };
  }
  if (account.status === "Pending") {
    return { ok: false, redirectTo: "/account-pending" };
  }
  return { ok: true };
}
