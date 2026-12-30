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

export type AccidentStatus =
  | "Submitted"
  | "Under Review"
  | "Additional Information Required"
  | "Reviewed"
  | "Closed";

/** A company accident category name: the `DEFAULT_ACCIDENT_CATEGORIES` plus any the company adds. */
export type AccidentType = string;

export type ReportingChannel =
  | "Walk-in"
  | "Phone"
  | "Email"
  | "Police notification"
  | "Other";

/** Only set on reports from the API: the reporting company owns them, linked insurers get a masked copy. */
export type AccidentAccess = "Owner" | "Involved";

export interface AccidentPerson {
  name: string;
  phone?: string;
  licenseNumber?: string;
  notes?: string;
}

export interface AccidentInvolvedVehicle {
  vehicleId?: string;
  registrationNumber: string;
  ownerCustomerId?: string;
  notes?: string;
  /** Set when insurer-scope masking hides another party's vehicle details. */
  detailsWithheld?: boolean;
  policyId?: string;
  policyNumber?: string;
}

export interface AccidentAttachment {
  id: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  category: string;
  storageRef: string;
  uploadedBy: string;
  uploadedAt: string;
  possibleReuse?: { accidentId: string; referenceNumber: string }[];
}

export interface Accident {
  id: string;
  referenceNumber: string;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  roadDescription: string;
  accidentType: AccidentType;
  description: string;
  weatherConditions?: string;
  roadConditions?: string;
  reportingCustomerId: string;
  reportingChannel?: ReportingChannel;
  driver: AccidentPerson;
  otherParties: AccidentPerson[];
  witnesses: AccidentPerson[];
  involvedVehicles: AccidentInvolvedVehicle[];
  policeReportRef?: string;
  anotherPartyInvolved: boolean;
  latitude?: number;
  longitude?: number;
  reporterType?: string;
  reporterRelationship?: string;
  status: AccidentStatus;
  attachments: AccidentAttachment[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  access?: AccidentAccess;
}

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

export type ClaimStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Assigned"
  | "Assessment Pending"
  | "Investigation Pending"
  | "Additional Information Required"
  | "Approved"
  | "Partially Approved"
  | "Rejected"
  | "Settlement Pending"
  | "Settled"
  | "Closed";

export type ClaimCurrency = "USD" | "ETB" | "EUR";

export interface ClaimCoverageSnapshot {
  policyNumber: string;
  productType: ProductType;
  startDate: string;
  endDate: string;
  sumInsured: number;
  deductible: number;
  coverageDetails: string;
  insurerName?: string;
  currency?: ClaimCurrency;
  policyStatus?: PolicyStatus;
  vehicleRegistration?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: number;
  capturedAt?: string;
}

export interface ClaimDecision {
  id: string;
  action: string;
  fromStatus: ClaimStatus | null;
  toStatus: ClaimStatus;
  note: string;
  actorAccountId: string;
  actorName: string;
  createdAt: string;
  reasonCode?: string;
  approvedAmount?: number;
  currency?: ClaimCurrency;
  previousOfficerAccountId?: string;
  nextOfficerAccountId?: string;
}

export interface ClaimAttachment {
  id: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  category: string;
  storageRef: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface Claim {
  id: string;
  referenceNumber: string;
  accidentId: string;
  customerId: string;
  vehicleId: string;
  policyId: string;
  accidentDate: string;
  submittedAt: string;
  description: string;
  damageType: string;
  requestedCompensation?: number;
  currency?: ClaimCurrency;
  coverageSnapshot: ClaimCoverageSnapshot;
  attachments: ClaimAttachment[];
  assignedOfficerAccountId?: string;
  assignedOfficerName?: string;
  accidentReference?: string;
  customerName?: string;
  status: ClaimStatus;
  decisions: ClaimDecision[];
  /** Customers may appeal a rejected claim once. */
  appealCount?: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  entityType:
    | "customer"
    | "vehicle"
    | "policy"
    | "premium"
    | "payment"
    | "accident"
    | "claim"
    | "premium-rule";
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
  insurerId?: string;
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
  insurerId?: string;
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
  /** Set by the server (ETB, USD or EUR); browser-only policies have none. */
  currency?: string;
  startDate: string;
  endDate: string;
  status: PolicyStatus;
  renewedFromPolicyId?: string;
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
  version: 4;
  customers: Customer[];
  vehicles: Vehicle[];
  policies: Policy[];
  premiums: Premium[];
  paymentTransactions: PaymentTransaction[];
  documents: CustomerDocument[];
  verificationHistory: VerificationHistoryEntry[];
  activityEvents: ActivityEvent[];
  insuranceCompanies: InsuranceCompany[];
  accidents: Accident[];
  claims: Claim[];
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
  insurerId?: string;
  roles?: string[];
}
