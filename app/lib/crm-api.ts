import { mapAccident, type NestAccident } from "@/app/lib/accidents-api";
import { mapClaim, type NestClaim } from "@/app/lib/claims-api";
import { labels, type CodeOf } from "@/app/lib/api-labels";
import type * as core from "@/app/lib/insurance-ops-core";
import type {
  ActivityEvent,
  Customer,
  CustomerAccountStatus,
  CustomerDocument,
  CustomerVerificationStatus,
  IdType,
  InsuranceCompany,
  InsuranceOpsState,
  PaymentTransaction,
  Policy,
  PolicyStatus,
  Premium,
  PremiumScheduleInput,
  PremiumStatus,
  ProductType,
  Vehicle,
  VehicleStatus,
  VehicleType,
  VehicleVerificationStatus,
  VerificationHistoryEntry,
} from "@/app/lib/insurance-ops-types";
import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";
import type {
  createPremiumRule as createPremiumRuleCore,
  PremiumAmountType,
  PremiumRule,
  PremiumRuleStatus,
} from "@/app/lib/staff-workflow-core";

const CRM = "/api/v1/company";

const ID_TYPE = labels({
  NATIONAL_ID: "National ID",
  PASSPORT: "Passport",
  DRIVER_LICENSE: "Driver License",
  OTHER: "Other",
} as const satisfies Record<string, IdType>);

const CUSTOMER_VERIFICATION = labels({
  UNVERIFIED: "Unverified",
  PENDING_REVIEW: "Pending review",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  MORE_INFO_REQUESTED: "More info requested",
} as const satisfies Record<string, CustomerVerificationStatus>);

const ACCOUNT_STATUS = labels({
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  SUSPENDED: "Suspended",
} as const satisfies Record<string, CustomerAccountStatus>);

const VEHICLE_VERIFICATION = labels({
  PENDING: "Pending",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
} as const satisfies Record<string, VehicleVerificationStatus>);

const VEHICLE_STATUS = labels({
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  DISPOSED: "Disposed",
} as const satisfies Record<string, VehicleStatus>);

const VEHICLE_TYPE = labels({
  PRIVATE: "Private",
  COMMERCIAL: "Commercial",
  MOTORCYCLE: "Motorcycle",
  OTHER: "Other",
} as const satisfies Record<string, VehicleType>);

const POLICY_STATUS = labels({
  DRAFT: "Draft",
  PENDING: "Pending",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
} as const satisfies Record<string, PolicyStatus>);

const PRODUCT_TYPE = labels({
  COMPREHENSIVE: "Comprehensive",
  THIRD_PARTY: "Third-party",
} as const satisfies Record<string, ProductType>);

const PREMIUM_STATUS = labels({
  DUE: "Due",
  PAID: "Paid",
  OVERDUE: "Overdue",
  WAIVED: "Waived",
  CANCELLED: "Cancelled",
} as const satisfies Record<string, PremiumStatus>);

const DECISION = labels({
  APPROVE: "Approve",
  REJECT: "Reject",
  REQUEST_MORE_INFO: "Request more info",
} as const satisfies Record<string, VerificationHistoryEntry["decision"]>);

const RULE_STATUS = labels({
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending Approval",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  SUPERSEDED: "Superseded",
} as const satisfies Record<string, PremiumRuleStatus>);

const AMOUNT_TYPE = labels({
  PERCENTAGE: "Percentage",
  FIXED_AMOUNT: "Fixed amount",
} as const satisfies Record<string, PremiumAmountType>);

export type NestCustomer = Omit<
  Customer,
  "identificationType" | "verificationStatus" | "accountStatus"
> & {
  identificationType: CodeOf<typeof ID_TYPE>;
  verificationStatus: CodeOf<typeof CUSTOMER_VERIFICATION>;
  accountStatus: CodeOf<typeof ACCOUNT_STATUS>;
};

type NestVehicle = Omit<Vehicle, "vehicleType" | "verificationStatus" | "status"> & {
  vehicleType: CodeOf<typeof VEHICLE_TYPE>;
  verificationStatus: CodeOf<typeof VEHICLE_VERIFICATION>;
  status: CodeOf<typeof VEHICLE_STATUS>;
};

type NestPolicy = Omit<Policy, "productType" | "status"> & {
  productType: CodeOf<typeof PRODUCT_TYPE>;
  status: CodeOf<typeof POLICY_STATUS>;
};

type NestPremium = Omit<Premium, "status"> & {
  status: CodeOf<typeof PREMIUM_STATUS>;
};

type NestDocument = Omit<CustomerDocument, "storageRef"> & {
  sha256: string;
  downloadPath: string;
};

type NestVerification = Omit<VerificationHistoryEntry, "decision"> & {
  decision: CodeOf<typeof DECISION>;
};

type NestPremiumRule = Omit<PremiumRule, "rateType" | "deductibleType" | "status"> & {
  rateType: CodeOf<typeof AMOUNT_TYPE>;
  deductibleType: CodeOf<typeof AMOUNT_TYPE>;
  status: CodeOf<typeof RULE_STATUS>;
};

type NestSnapshot = {
  company: InsuranceCompany;
  customers: NestCustomer[];
  vehicles: NestVehicle[];
  policies: NestPolicy[];
  premiums: NestPremium[];
  payments: PaymentTransaction[];
  documents: NestDocument[];
  verifications: NestVerification[];
  activityEvents: ActivityEvent[];
  accidents: NestAccident[];
  claims: NestClaim[];
};

export type CrmSlice = Pick<
  InsuranceOpsState,
  | "customers"
  | "vehicles"
  | "policies"
  | "premiums"
  | "paymentTransactions"
  | "documents"
  | "verificationHistory"
  | "activityEvents"
  | "accidents"
  | "claims"
>;

export type CrmSnapshot = CrmSlice & { company: InsuranceCompany };

export const EMPTY_CRM: CrmSlice = {
  customers: [],
  vehicles: [],
  policies: [],
  premiums: [],
  paymentTransactions: [],
  documents: [],
  verificationHistory: [],
  activityEvents: [],
  accidents: [],
  claims: [],
};

export function pickCrmSlice(source: CrmSlice): CrmSlice {
  return {
    customers: source.customers,
    vehicles: source.vehicles,
    policies: source.policies,
    premiums: source.premiums,
    paymentTransactions: source.paymentTransactions,
    documents: source.documents,
    verificationHistory: source.verificationHistory,
    activityEvents: source.activityEvents,
    accidents: source.accidents,
    claims: source.claims,
  };
}

export function mapCustomer(row: NestCustomer): Customer {
  return {
    ...row,
    identificationType: ID_TYPE.label(row.identificationType),
    verificationStatus: CUSTOMER_VERIFICATION.label(row.verificationStatus),
    accountStatus: ACCOUNT_STATUS.label(row.accountStatus),
  };
}

function mapVehicle(row: NestVehicle): Vehicle {
  return {
    ...row,
    vehicleType: VEHICLE_TYPE.label(row.vehicleType),
    verificationStatus: VEHICLE_VERIFICATION.label(row.verificationStatus),
    status: VEHICLE_STATUS.label(row.status),
  };
}

function mapPolicy(row: NestPolicy): Policy {
  return {
    ...row,
    productType: PRODUCT_TYPE.label(row.productType),
    status: POLICY_STATUS.label(row.status),
  };
}

function mapPremium(row: NestPremium): Premium {
  return { ...row, status: PREMIUM_STATUS.label(row.status) };
}

function mapDocument(row: NestDocument): CustomerDocument {
  return {
    id: row.id,
    customerId: row.customerId,
    vehicleId: row.vehicleId,
    policyId: row.policyId,
    fileName: row.fileName,
    fileType: row.fileType,
    sizeBytes: row.sizeBytes,
    purpose: row.purpose,
    storageRef: row.downloadPath,
    uploadedBy: row.uploadedBy,
    uploadedAt: row.uploadedAt,
  };
}

function mapVerification(row: NestVerification): VerificationHistoryEntry {
  return { ...row, decision: DECISION.label(row.decision) };
}

function mapPremiumRule(row: NestPremiumRule): PremiumRule {
  return {
    ...row,
    rateType: AMOUNT_TYPE.label(row.rateType),
    deductibleType: AMOUNT_TYPE.label(row.deductibleType),
    status: RULE_STATUS.label(row.status),
  };
}

export async function fetchCrmSnapshot(): Promise<CrmSnapshot> {
  const body = await nestFetch<NestSnapshot>(`${CRM}/crm-snapshot`);
  return {
    company: body.company,
    customers: body.customers.map(mapCustomer),
    vehicles: body.vehicles.map(mapVehicle),
    policies: body.policies.map(mapPolicy),
    premiums: body.premiums.map(mapPremium),
    paymentTransactions: body.payments,
    documents: body.documents.map(mapDocument),
    verificationHistory: body.verifications.map(mapVerification),
    activityEvents: body.activityEvents.map((event) => ({
      ...event,
      meta: { ...event.meta, insurerId: body.company.id },
    })),
    accidents: body.accidents.map(mapAccident),
    claims: body.claims.map(mapClaim),
  };
}

function send<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) {
  return nestFetch<T>(`${CRM}${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

type CustomerInput = Parameters<typeof core.createCustomer>[2];
type CustomerUpdate = Parameters<typeof core.updateCustomer>[3];
type DuplicateReview = NonNullable<Parameters<typeof core.createCustomer>[3]>;
type VehicleInput = Parameters<typeof core.createVehicle>[2];
type VehicleUpdate = Parameters<typeof core.updateVehicle>[3];
type PolicyInput = Parameters<typeof core.createPolicy>[2];
type PolicyUpdate = Parameters<typeof core.updatePolicy>[3];
type PremiumInput = Parameters<typeof core.createPremium>[2];
type PaymentInput = Parameters<typeof core.recordPremiumPayment>[3];
export type PremiumRuleInput = Parameters<typeof createPremiumRuleCore>[2];

function customerBody(input: CustomerUpdate, review: DuplicateReview) {
  return {
    firstName: input.firstName,
    middleName: input.middleName,
    lastName: input.lastName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    email: input.email,
    phone: input.phone,
    alternativePhone: input.alternativePhone,
    address: input.address,
    region: input.region,
    city: input.city,
    identificationType: input.identificationType
      ? ID_TYPE.code(input.identificationType)
      : undefined,
    identificationNumber: input.identificationNumber,
    acknowledgeDuplicates: review.acknowledgeDuplicates,
    reviewedDuplicateIds: review.reviewedDuplicateIds,
  };
}

export async function createCustomer(input: CustomerInput, review: DuplicateReview = {}) {
  return mapCustomer(
    await send<NestCustomer>("POST", "/customers", customerBody(input, review))
  );
}

export async function updateCustomer(
  customerId: string,
  updates: CustomerUpdate,
  review: DuplicateReview = {}
) {
  return mapCustomer(
    await send<NestCustomer>("PATCH", `/customers/${customerId}`, customerBody(updates, review))
  );
}

export async function setCustomerAccountStatus(
  customerId: string,
  status: CustomerAccountStatus
) {
  await send("PATCH", `/customers/${customerId}/status`, {
    status: ACCOUNT_STATUS.code(status),
  });
}

export async function submitCustomerForReview(customerId: string) {
  await send("POST", `/customers/${customerId}/submit-verification`);
}

export async function decideCustomerVerification(
  customerId: string,
  decision: VerificationHistoryEntry["decision"],
  note: string
) {
  await send("POST", `/customers/${customerId}/verification`, {
    decision: DECISION.code(decision),
    note,
  });
}

export async function linkPortalAccount(customerId: string, email: string) {
  await send("POST", `/customers/${customerId}/portal-link`, { email });
}

export async function unlinkPortalAccount(customerId: string) {
  await send("DELETE", `/customers/${customerId}/portal-link`);
}

export async function deleteCustomer(customerId: string) {
  await send("DELETE", `/customers/${customerId}`);
}

export async function uploadCustomerDocument(
  customerId: string,
  input: {
    file: Blob;
    fileName: string;
    purpose: string;
    vehicleId?: string;
    policyId?: string;
  }
): Promise<CustomerDocument> {
  const form = new FormData();
  form.append("file", input.file, input.fileName);
  form.append("purpose", input.purpose);
  if (input.vehicleId) form.append("vehicleId", input.vehicleId);
  if (input.policyId) form.append("policyId", input.policyId);
  return mapDocument(
    await nestFetch<NestDocument>(`${CRM}/customers/${customerId}/documents`, {
      method: "POST",
      body: form,
    })
  );
}

export async function downloadCustomerDocument(downloadPath: string): Promise<Blob> {
  if (!downloadPath.startsWith(`${CRM}/documents/`)) {
    throw new Error("This document is not stored on the server.");
  }
  return nestFetchBlob(downloadPath);
}

function vehicleBody(input: VehicleUpdate) {
  return {
    registrationNumber: input.registrationNumber,
    vin: input.vin,
    make: input.make,
    model: input.model,
    year: input.year,
    color: input.color,
    vehicleType: input.vehicleType ? VEHICLE_TYPE.code(input.vehicleType) : undefined,
    ownershipStartDate: input.ownershipStartDate,
    ownershipEndDate: input.ownershipEndDate,
  };
}

export async function createVehicle(input: VehicleInput) {
  return mapVehicle(
    await send<NestVehicle>("POST", "/vehicles", {
      customerId: input.customerId,
      ...vehicleBody(input),
    })
  );
}

export async function updateVehicle(vehicleId: string, updates: VehicleUpdate) {
  await send("PATCH", `/vehicles/${vehicleId}`, vehicleBody(updates));
}

export async function setVehicleStatus(vehicleId: string, status: VehicleStatus) {
  await send("PATCH", `/vehicles/${vehicleId}/status`, {
    status: VEHICLE_STATUS.code(status),
  });
}

export async function setVehicleVerificationStatus(
  vehicleId: string,
  status: VehicleVerificationStatus
) {
  await send("PATCH", `/vehicles/${vehicleId}/verification`, {
    status: VEHICLE_VERIFICATION.code(status),
  });
}

export async function transferVehicle(
  vehicleId: string,
  input: { toCustomerId: string; transferDate: string }
) {
  const moved = await send<{ sourceVehicleId: string; vehicle: NestVehicle }>(
    "POST",
    `/vehicles/${vehicleId}/transfer`,
    { toCustomerId: input.toCustomerId, transferDate: input.transferDate }
  );
  return { sourceVehicleId: moved.sourceVehicleId, vehicle: mapVehicle(moved.vehicle) };
}

function policyBody(input: PolicyUpdate) {
  return {
    productType: input.productType ? PRODUCT_TYPE.code(input.productType) : undefined,
    coverageDetails: input.coverageDetails,
    sumInsured: input.sumInsured,
    deductible: input.deductible,
    currency: input.currency,
    startDate: input.startDate,
    endDate: input.endDate,
  };
}

export async function createPolicy(input: PolicyInput) {
  return mapPolicy(
    await send<NestPolicy>("POST", "/policies", {
      customerId: input.customerId,
      vehicleId: input.vehicleId,
      ...policyBody(input),
    })
  );
}

export async function updatePolicy(policyId: string, updates: PolicyUpdate) {
  await send("PATCH", `/policies/${policyId}`, policyBody(updates));
}

export async function submitPolicy(policyId: string) {
  await send("POST", `/policies/${policyId}/submit`);
}

export async function activatePolicy(policyId: string, schedule: PremiumScheduleInput) {
  const activated = await send<{ policy: NestPolicy; premiumIds: string[] }>(
    "POST",
    `/policies/${policyId}/activate`,
    {
      totalPremium: schedule.totalPremium,
      currency: schedule.currency,
      installmentCount: schedule.installmentCount,
      firstDueDate: schedule.firstDueDate,
      periodLabel: schedule.periodLabel,
    }
  );
  return { policy: mapPolicy(activated.policy), premiumIds: activated.premiumIds };
}

export async function cancelPolicy(policyId: string) {
  await send("POST", `/policies/${policyId}/cancel`);
}

export async function renewPolicy(policyId: string) {
  return mapPolicy(
    await send<NestPolicy>("POST", `/policies/${policyId}/renew`)
  );
}

export async function createPremium(input: PremiumInput) {
  return mapPremium(
    await send<NestPremium>("POST", "/premiums", {
      policyId: input.policyId,
      dueDate: input.dueDate,
      amount: input.amount,
      currency: input.currency,
      periodLabel: input.periodLabel,
    })
  );
}

export async function recordPremiumPayment(premiumId: string, input: PaymentInput) {
  await send("POST", `/premiums/${premiumId}/payments`, {
    amount: input.amount,
    paidDate: input.paidDate,
    paymentReference: input.paymentReference,
  });
}

export async function waivePremium(premiumId: string) {
  await send("POST", `/premiums/${premiumId}/waive`);
}

export async function cancelPremium(premiumId: string) {
  await send("POST", `/premiums/${premiumId}/cancel`);
}

const text = (value?: string) => value?.trim() || undefined;

function amount(value?: string) {
  const cleaned = value?.replace(/,/g, "").trim();
  return cleaned ? Number(cleaned) : undefined;
}

export async function listPremiumRules(): Promise<PremiumRule[]> {
  const rows = await nestFetch<NestPremiumRule[]>(`${CRM}/premium-rules`);
  return rows.map(mapPremiumRule);
}

export async function createPremiumRule(input: PremiumRuleInput): Promise<PremiumRule> {
  return mapPremiumRule(
    await send<NestPremiumRule>("POST", "/premium-rules", {
      name: input.name.trim(),
      productType: input.productType.trim(),
      coverageType: input.coverageType.trim(),
      vehicleCategory: input.vehicleCategory.trim(),
      vehicleUsage: text(input.vehicleUsage),
      effectiveDate: input.effectiveDate.trim(),
      effectiveEndDate: text(input.effectiveEndDate),
      baseRate: amount(input.baseRate),
      rateType: AMOUNT_TYPE.code(input.rateType),
      deductible: amount(input.deductible),
      deductibleType: AMOUNT_TYPE.code(input.deductibleType),
      riskLoading: text(input.riskLoading),
      discountConditions: text(input.discountConditions),
      minimumPremium: amount(input.minimumPremium),
      maximumPremium: amount(input.maximumPremium),
      description: text(input.description),
    })
  );
}

export async function submitPremiumRule(ruleId: string) {
  await send("POST", `/premium-rules/${ruleId}/submit`);
}

export async function approvePremiumRule(ruleId: string) {
  await send("POST", `/premium-rules/${ruleId}/approve`);
}

export async function returnPremiumRule(ruleId: string) {
  await send("POST", `/premium-rules/${ruleId}/return`);
}
