export type UserRole =
  | "Vehicle Owner"
  | "Insurer Applicant"
  | "Platform Administrator"
  | "System Administrator"
  | "Insurance Officer"
  | "Underwriter"
  | "Surveyor"
  | "Claims Fraud Investigator"
  | "Settlement Approver"
  | "Garage Manager"
  | "Salvage Buyer"
  | "Payment Administrator"
  | "Recovery Officer"
  | "Tender Officer"
  | "Customer Service"
  | "Auditor"
  | "Management"
  | "Traffic Police";

export type AccountStatus = "Active" | "Pending" | "Suspended";

export type AuthAccountState = AccountStatus | "Locked";

export type OtpPurpose = "verification" | "login" | "recovery";

export type OtpChallengeStatus =
  | "sent"
  | "verified"
  | "invalid"
  | "expired"
  | "rate-limited";

export interface OtpChallenge {
  code: string;
  identifier: string;
  purpose: OtpPurpose;
  expiresAt: string;
  resendAvailableAt: string;
  resendCount: number;
  maxResends: number;
  attempts: number;
  maxAttempts: number;
}

export interface LoginAttemptState {
  count: number;
  lockedUntil: string | null;
}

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
  | "premium-rule:manage"
  | "premium-rule:view"
  | "premium-rule:approve"
  | "accident:view"
  | "accident:create"
  | "accident:edit"
  | "accident:review"
  | "accident-category:manage"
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
  | "settlement:view"
  | "settlement:create"
  | "settlement:edit"
  | "settlement:approve"
  | "settlement:reverse"
  | "recovery:view"
  | "recovery:manage"
  | "recovery:create"
  | "recovery:notice"
  | "recovery:collect"
  | "recovery:write_off"
  | "recovery:close"
  | "tender:view"
  | "tender:manage"
  | "tender:create"
  | "tender:bid"
  | "analytics:view"
  | "notification:view"
  | "report:view"
  | "user:manage"
  | "role:manage"
  | "audit:view"
  | "profile:password"
  | "platform:view"
  | "insurer-application:view"
  | "insurer-application:edit"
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
  /** Insurance company being registered by an Insurer Applicant. */
  companyLegalName?: string;
  status: AccountStatus;
  emailVerified: boolean;
  phoneVerified?: boolean;
  totpEnabled?: boolean;
  totpSecret?: string;
  createdAt: string;
  isSeed?: boolean;
}
