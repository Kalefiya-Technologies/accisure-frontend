export type UserRole =
  | "Vehicle Owner"
  | "System Administrator"
  | "Insurance Officer"
  | "Insurance Staff"
  | "Damage Assessor"
  | "Fraud Investigator"
  | "Garage Manager"
  | "Payment Administrator"
  | "Traffic Police";

export type AccountStatus = "Active" | "Pending" | "Suspended";

export type Permission =
  | "dashboard:view"
  | "customer:view"
  | "customer:create"
  | "customer:edit"
  | "customer:verify"
  | "customer:manage-status"
  | "vehicle:view"
  | "vehicle:create"
  | "vehicle:edit"
  | "vehicle:verify"
  | "policy:view"
  | "policy:create"
  | "policy:edit"
  | "policy:activate"
  | "policy:cancel"
  | "premium:view"
  | "premium:create"
  | "premium:record-payment"
  | "premium:waive"
  | "premium:cancel"
  | "accident:view"
  | "accident:create"
  | "accident:edit"
  | "accident:review"
  | "claim:view"
  | "claim:create"
  | "claim:edit"
  | "claim:evaluate"
  | "claim:review"
  | "claim:approve"
  | "claim:assign"
  | "assessment:view"
  | "assessment:review"
  | "investigation:view"
  | "investigation:manage"
  | "garage:view"
  | "repair:manage"
  | "quotation:manage"
  | "payment:view"
  | "payment:process"
  | "notification:view"
  | "report:view"
  | "user:manage"
  | "role:manage"
  | "audit:view"
  | "profile:password"
  | "police:view"
  | "police:refer"
  | "police:investigate"
  | "police:record-report"
  // Legacy aliases retained for backward compatibility across Module 2 screens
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
  roles: UserRole[];
  customPermissions?: Permission[];
  /** Optional tenant scope for insurer-limited staff views. */
  insurerId?: string;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  isSeed?: boolean;
}
