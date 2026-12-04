export type CustomerVerificationStatus =
  | "Unverified"
  | "Pending review"
  | "Verified"
  | "Rejected"
  | "More info requested";

export type CustomerAccountStatus = "Active" | "Inactive" | "Suspended";

export type IdType = "National ID" | "Passport" | "Driver License" | "Other";

export type VehicleVerificationStatus = "Pending" | "Verified" | "Rejected";
export type VehicleStatus = "Active" | "Inactive" | "Disposed";
export type VehicleType = "Private" | "Commercial" | "Motorcycle" | "Other";

export type PolicyStatus = "Draft" | "Pending" | "Active" | "Expired" | "Cancelled";
export type ProductType = "Comprehensive" | "Third-party";

export type PremiumStatus = "Due" | "Paid" | "Overdue" | "Waived" | "Cancelled";

export interface CustomerDocument {
  id: string;
  customerId: string;
  vehicleId?: string;
  policyId?: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  purpose: string;
  storageRef: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface VerificationHistoryEntry {
  id: string;
  customerId: string;
  decision: "Approve" | "Reject" | "Request more info";
  note: string;
  staffAccountId: string;
  staffName: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  entityType: "customer" | "vehicle" | "policy" | "premium" | "payment";
  entityId: string;
  customerId?: string;
  action: string;
  summary: string;
  actorAccountId: string;
  actorName: string;
  createdAt: string;
  meta?: Record<string, string>;
}

export interface Customer {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string;
  gender?: string;
  email: string;
  phone: string;
  alternativePhone?: string;
  address: string;
  region: string;
  city: string;
  identificationType: IdType;
  identificationNumber: string;
  verificationStatus: CustomerVerificationStatus;
  accountStatus: CustomerAccountStatus;
  linkedAccountId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Ownership record for a physical vehicle identity (plate and/or VIN). */
export interface Vehicle {
  id: string;
  customerId: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  color: string;
  vin?: string;
  vehicleType: VehicleType;
  ownershipStartDate: string;
  ownershipEndDate?: string;
  verificationStatus: VehicleVerificationStatus;
  status: VehicleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Policy {
  id: string;
  policyNumber: string;
  customerId: string;
  vehicleId: string;
  insuranceCompanyId: string;
  productType: ProductType;
  coverageDetails: string;
  sumInsured: number;
  deductible: number;
  startDate: string;
  endDate: string;
  status: PolicyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PremiumScheduleInput {
  totalPremium: number;
  currency: string;
  installmentCount: number;
  firstDueDate: string;
  periodLabel: string;
}

/** Invoice / installment. */
export interface Premium {
  id: string;
  policyId: string;
  customerId: string;
  dueDate: string;
  amount: number;
  currency: string;
  periodLabel: string;
  status: PremiumStatus;
  paidDate?: string;
  invoiceNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  premiumId: string;
  amount: number;
  currency: string;
  paymentReference: string;
  paidDate: string;
  recordedBy: string;
  createdAt: string;
}

export interface InsuranceCompany {
  id: string;
  name: string;
}

export interface InsuranceOpsState {
  version: 2;
  customers: Customer[];
  vehicles: Vehicle[];
  policies: Policy[];
  premiums: Premium[];
  paymentTransactions: PaymentTransaction[];
  documents: CustomerDocument[];
  verificationHistory: VerificationHistoryEntry[];
  activityEvents: ActivityEvent[];
  insuranceCompanies: InsuranceCompany[];
  accidentRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
  claimRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
}

export type OpsActionResult =
  | { ok: true; id?: string; ids?: string[]; warnings?: string[] }
  | {
      ok: false;
      error: string;
      duplicates?: Customer[];
      reviewedDuplicateIds?: string[];
    };

export type StorageStatus =
  | "ready"
  | "empty_seeded"
  | "migrated_from_v1"
  | "corrupt_reseeded"
  | "unsupported_newer_version";

export interface OpsActor {
  accountId: string;
  name: string;
  permissions: string[];
}
