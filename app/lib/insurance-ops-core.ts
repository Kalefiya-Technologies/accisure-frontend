import type {
  Accident,
  AccidentAttachment,
  AccidentInvolvedVehicle,
  AccidentPerson,
  AccidentStatus,
  AccidentType,
  ActivityEvent,
  Claim,
  ClaimAttachment,
  ClaimCoverageSnapshot,
  ClaimCurrency,
  ClaimDecision,
  ClaimStatus,
  Customer,
  CustomerAccountStatus,
  CustomerDocument,
  CustomerVerificationStatus,
  InsuranceOpsState,
  OpsActor,
  OpsActionResult,
  PaymentTransaction,
  Policy,
  PolicyStatus,
  Premium,
  PremiumScheduleInput,
  PremiumStatus,
  Vehicle,
  VehicleStatus,
  VehicleVerificationStatus,
  VerificationHistoryEntry,
} from "./insurance-ops-types";

type CustomerDuplicateFields = Pick<
  Customer,
  "email" | "phone" | "identificationNumber"
>;

type VehicleIdentity = Pick<Vehicle, "registrationNumber" | "vin">;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase();
}

export function normalizeVin(vin: string | undefined): string | undefined {
  const normalized = vin?.trim().toUpperCase();
  return normalized || undefined;
}

export function todayDateOnly(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addCalendarMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(year, month - 1 + months, 1);
  const targetYear = target.getFullYear();
  const targetMonth = target.getMonth();
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();

  return [
    targetYear,
    String(targetMonth + 1).padStart(2, "0"),
    String(Math.min(day, lastDay)).padStart(2, "0"),
  ].join("-");
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function findCustomerDuplicates(
  customers: Customer[],
  fields: CustomerDuplicateFields,
  excludeId?: string
): Customer[] {
  const email = normalizeEmail(fields.email);
  const phone = normalizePhone(fields.phone);
  const identificationNumber = fields.identificationNumber.trim().toUpperCase();

  return customers.filter(
    (customer) =>
      customer.id !== excludeId &&
      (normalizeEmail(customer.email) === email ||
        normalizePhone(customer.phone) === phone ||
        customer.identificationNumber.trim().toUpperCase() ===
          identificationNumber)
  );
}

export function isActiveOwnership(
  vehicle: Vehicle,
  asOfDate: string
): boolean {
  return (
    vehicle.status === "Active" &&
    vehicle.ownershipStartDate <= asOfDate &&
    (!vehicle.ownershipEndDate || asOfDate < vehicle.ownershipEndDate)
  );
}

export function hasActiveOwnerConflict(
  vehicles: Vehicle[],
  identity: VehicleIdentity,
  excludeVehicleId?: string,
  asOfDate: string = todayDateOnly()
): boolean {
  return vehicles.some((vehicle) => {
    if (
      vehicle.id === excludeVehicleId ||
      !isActiveOwnership(vehicle, asOfDate)
    ) {
      return false;
    }

    return samePhysicalIdentity(vehicle, identity);
  });
}

export function samePhysicalIdentity(
  a: VehicleIdentity,
  b: VehicleIdentity
): boolean {
  const aVin = normalizeVin(a.vin);
  const bVin = normalizeVin(b.vin);

  return (
    normalizePlate(a.registrationNumber) ===
      normalizePlate(b.registrationNumber) ||
    (aVin !== undefined && bVin !== undefined && aVin === bVin)
  );
}

// Use samePhysicalIdentity for equality; this key is display/listing metadata only.
export function physicalIdentityKey(vehicle: VehicleIdentity): string {
  const plate = normalizePlate(vehicle.registrationNumber);
  const vin = normalizeVin(vehicle.vin);
  return `plate:${plate}|vin:${vin ?? ""}`;
}

export function isPolicyEffective(policy: Policy, today: string): boolean {
  return (
    policy.status === "Active" &&
    policy.startDate <= today &&
    policy.endDate >= today
  );
}

export function derivePolicyStatus(
  policy: Policy,
  today: string
): PolicyStatus {
  return policy.status === "Active" && policy.endDate < today
    ? "Expired"
    : policy.status;
}

export function hasOverlappingActivePolicy(
  policies: Policy[],
  vehicles: Vehicle[],
  candidate: Policy,
  excludePolicyId?: string
): boolean {
  const candidateVehicle = vehicles.find(
    (vehicle) => vehicle.id === candidate.vehicleId
  );
  if (!candidateVehicle) {
    return false;
  }

  return policies.some((policy) => {
    if (
      policy.id === excludePolicyId ||
      policy.status !== "Active" ||
      policy.productType !== candidate.productType ||
      policy.startDate > candidate.endDate ||
      policy.endDate < candidate.startDate
    ) {
      return false;
    }

    const policyVehicle = vehicles.find(
      (vehicle) => vehicle.id === policy.vehicleId
    );
    return (
      policyVehicle !== undefined &&
      samePhysicalIdentity(policyVehicle, candidateVehicle)
    );
  });
}

export function splitPremiumSchedule(
  schedule: PremiumScheduleInput
): { amount: number; dueDate: string }[] {
  const totalMinor = Math.round(schedule.totalPremium * 100);
  const base = Math.floor(totalMinor / schedule.installmentCount);
  const remainder = totalMinor % schedule.installmentCount;

  return Array.from({ length: schedule.installmentCount }, (_, index) => ({
    amount: (base + (index < remainder ? 1 : 0)) / 100,
    dueDate: addCalendarMonths(schedule.firstDueDate, index),
  }));
}

export function getPremiumAmountPaid(
  premiumId: string,
  transactions: PaymentTransaction[]
): number {
  return transactions
    .filter((transaction) => transaction.premiumId === premiumId)
    .reduce((sum, transaction) => sum + transaction.amount, 0);
}

export function getPremiumBalanceRemaining(
  premium: Premium,
  transactions: PaymentTransaction[]
): number {
  if (
    premium.status === "Paid" ||
    premium.status === "Waived" ||
    premium.status === "Cancelled"
  ) {
    return 0;
  }

  return premium.amount - getPremiumAmountPaid(premium.id, transactions);
}

export function derivePremiumStatus(
  premium: Premium,
  transactions: PaymentTransaction[],
  today: string
): PremiumStatus {
  if (
    premium.status === "Paid" ||
    premium.status === "Waived" ||
    premium.status === "Cancelled"
  ) {
    return premium.status;
  }
  if (getPremiumAmountPaid(premium.id, transactions) >= premium.amount) {
    return "Paid";
  }
  return premium.dueDate < today ? "Overdue" : "Due";
}

export function customerHasBlockingRelations(
  state: InsuranceOpsState,
  customerId: string
): boolean {
  const customerPremiumIds = new Set(
    state.premiums
      .filter((premium) => premium.customerId === customerId)
      .map((premium) => premium.id)
  );

  return (
    state.vehicles.some((vehicle) => vehicle.customerId === customerId) ||
    state.policies.some((policy) => policy.customerId === customerId) ||
    customerPremiumIds.size > 0 ||
    state.paymentTransactions.some((transaction) =>
      customerPremiumIds.has(transaction.premiumId)
    ) ||
    state.documents.some((document) => document.customerId === customerId) ||
    state.verificationHistory.some(
      (entry) => entry.customerId === customerId
    ) ||
    state.activityEvents.some(
      (event) =>
        event.customerId === customerId ||
        (event.entityType === "customer" && event.entityId === customerId)
    ) ||
    state.accidents.some(
      (accident) => accident.reportingCustomerId === customerId
    ) ||
    state.claims.some((claim) => claim.customerId === customerId)
  );
}

export function sourceHasActivePolicies(
  policies: Policy[],
  vehicleId: string
): boolean {
  return policies.some(
    (policy) => policy.vehicleId === vehicleId && policy.status === "Active"
  );
}

export function actorHasPermission(
  actor: OpsActor,
  permission: string
): boolean {
  return actor.permissions.includes(permission);
}

export type OpsMutation = {
  state: InsuranceOpsState;
  result: OpsActionResult;
};

type CustomerCreateInput = Omit<
  Customer,
  | "id"
  | "verificationStatus"
  | "accountStatus"
  | "linkedAccountId"
  | "createdAt"
  | "updatedAt"
>;

type CustomerUpdateInput = Partial<
  Omit<
    Customer,
    | "id"
    | "verificationStatus"
    | "accountStatus"
    | "linkedAccountId"
    | "createdAt"
    | "updatedAt"
  >
>;

type DuplicateReview = {
  acknowledgeDuplicates?: boolean;
  reviewedDuplicateIds?: string[];
};

function reviewedDuplicateIdsMatch(
  duplicates: Customer[],
  reviewedDuplicateIds: string[] | undefined
): boolean {
  if (!reviewedDuplicateIds || reviewedDuplicateIds.length === 0) {
    return false;
  }
  const detectedIds = new Set(duplicates.map((duplicate) => duplicate.id));
  const reviewedIds = new Set(reviewedDuplicateIds);
  return (
    detectedIds.size > 0 &&
    detectedIds.size === reviewedIds.size &&
    [...detectedIds].every((id) => reviewedIds.has(id))
  );
}

type VehicleCreateInput = Omit<
  Vehicle,
  | "id"
  | "verificationStatus"
  | "status"
  | "ownershipEndDate"
  | "createdAt"
  | "updatedAt"
>;

type VehicleUpdateInput = Partial<
  Omit<
    Vehicle,
    | "id"
    | "customerId"
    | "verificationStatus"
    | "status"
    | "createdAt"
    | "updatedAt"
  >
>;

type PolicyCreateInput = Omit<
  Policy,
  "id" | "status" | "createdAt" | "updatedAt"
>;

type PolicyUpdateInput = Partial<
  Omit<
    Policy,
    "id" | "customerId" | "vehicleId" | "status" | "createdAt" | "updatedAt"
  >
>;

type PremiumCreateInput = Pick<
  Premium,
  "policyId" | "dueDate" | "amount" | "currency" | "periodLabel"
>;

type PaymentInput = Pick<
  PaymentTransaction,
  "amount" | "paidDate" | "paymentReference"
>;

function nowIso(): string {
  return new Date().toISOString();
}

function failed(state: InsuranceOpsState, error: string): OpsMutation {
  return { state, result: { ok: false, error } };
}

function denied(
  state: InsuranceOpsState,
  actor: OpsActor,
  permission: string
): OpsMutation | undefined {
  return actorHasPermission(actor, permission)
    ? undefined
    : failed(state, `Missing permission: ${permission}`);
}

function activity(
  actor: OpsActor,
  entityType: ActivityEvent["entityType"],
  entityId: string,
  action: string,
  summary: string,
  customerId?: string,
  meta?: Record<string, string>
): ActivityEvent {
  return {
    id: createId("activity"),
    entityType,
    entityId,
    customerId,
    action,
    summary,
    actorAccountId: actor.accountId,
    actorName: actor.name,
    createdAt: nowIso(),
    meta,
  };
}

function withActivity(
  state: InsuranceOpsState,
  event: ActivityEvent
): InsuranceOpsState {
  return {
    ...state,
    activityEvents: [...state.activityEvents, event],
  };
}

function normalizeCustomerFields<T extends CustomerCreateInput>(
  input: T
): T {
  return {
    ...input,
    email: normalizeEmail(input.email),
    phone: normalizePhone(input.phone),
    identificationNumber: input.identificationNumber.trim().toUpperCase(),
  };
}

export function createCustomer(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: CustomerCreateInput,
  review: DuplicateReview = {}
): OpsMutation {
  const permissionError = denied(state, actor, "customer:create");
  if (permissionError) return permissionError;

  const normalized = normalizeCustomerFields(input);
  const duplicates = findCustomerDuplicates(state.customers, normalized);
  if (duplicates.length > 0 && !review.acknowledgeDuplicates) {
    return {
      state,
      result: {
        ok: false,
        error: "Potential duplicate customer requires acknowledgement",
        duplicates,
      },
    };
  }
  if (
    review.acknowledgeDuplicates &&
    !reviewedDuplicateIdsMatch(duplicates, review.reviewedDuplicateIds)
  ) {
    return {
      state,
      result: {
        ok: false,
        error: "Reviewed duplicate ids must exactly match detected duplicates",
        duplicates,
      },
    };
  }

  const timestamp = nowIso();
  const customer: Customer = {
    ...normalized,
    id: createId("customer"),
    verificationStatus: "Unverified",
    accountStatus: "Active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const reviewedIds = review.reviewedDuplicateIds ?? [];
  const meta =
    duplicates.length > 0
      ? { reviewedDuplicateIds: reviewedIds.join(",") }
      : undefined;
  const next = withActivity(
    { ...state, customers: [...state.customers, customer] },
    activity(
      actor,
      "customer",
      customer.id,
      "created",
      "Customer created",
      customer.id,
      meta
    )
  );
  return { state: next, result: { ok: true, id: customer.id } };
}

export function updateCustomer(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string,
  updates: CustomerUpdateInput,
  review: DuplicateReview = {}
): OpsMutation {
  const permissionError = denied(state, actor, "customer:edit");
  if (permissionError) return permissionError;
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");

  const candidate = normalizeCustomerFields({ ...customer, ...updates });
  const duplicates = findCustomerDuplicates(
    state.customers,
    candidate,
    customerId
  );
  if (duplicates.length > 0 && !review.acknowledgeDuplicates) {
    return {
      state,
      result: {
        ok: false,
        error: "Potential duplicate customer requires acknowledgement",
        duplicates,
      },
    };
  }
  if (
    review.acknowledgeDuplicates &&
    !reviewedDuplicateIdsMatch(duplicates, review.reviewedDuplicateIds)
  ) {
    return {
      state,
      result: {
        ok: false,
        error: "Reviewed duplicate ids must exactly match detected duplicates",
        duplicates,
      },
    };
  }

  const updated: Customer = {
    ...customer,
    ...updates,
    email: candidate.email,
    phone: candidate.phone,
    identificationNumber: candidate.identificationNumber,
    updatedAt: nowIso(),
  };
  const reviewedIds = review.reviewedDuplicateIds ?? [];
  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) =>
        entry.id === customerId ? updated : entry
      ),
    },
    activity(
      actor,
      "customer",
      customerId,
      "updated",
      "Customer updated",
      customerId,
      duplicates.length > 0
        ? { reviewedDuplicateIds: reviewedIds.join(",") }
        : undefined
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function setCustomerAccountStatus(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string,
  status: CustomerAccountStatus
): OpsMutation {
  const permissionError = denied(state, actor, "customer:manage-status");
  if (permissionError) return permissionError;
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");

  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) =>
        entry.id === customerId
          ? { ...entry, accountStatus: status, updatedAt: nowIso() }
          : entry
      ),
    },
    activity(
      actor,
      "customer",
      customerId,
      "account-status-changed",
      `Customer account set to ${status}`,
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function submitCustomerForReview(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string
): OpsMutation {
  if (
    !actorHasPermission(actor, "customer:edit") &&
    !actorHasPermission(actor, "customer:verify")
  ) {
    return failed(state, "Missing permission: customer:edit or customer:verify");
  }
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");
  if (
    customer.verificationStatus !== "Unverified" &&
    customer.verificationStatus !== "More info requested"
  ) {
    return failed(
      state,
      "Only Unverified or More info requested customers can be submitted"
    );
  }

  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) =>
        entry.id === customerId
          ? {
              ...entry,
              verificationStatus: "Pending review",
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
    activity(
      actor,
      "customer",
      customerId,
      "submitted-for-review",
      "Customer submitted for verification",
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function decideCustomerVerification(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string,
  decision: VerificationHistoryEntry["decision"],
  note: string
): OpsMutation {
  const permissionError = denied(state, actor, "customer:verify");
  if (permissionError) return permissionError;
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");

  const statusByDecision: Record<
    VerificationHistoryEntry["decision"],
    CustomerVerificationStatus
  > = {
    Approve: "Verified",
    Reject: "Rejected",
    "Request more info": "More info requested",
  };
  const timestamp = nowIso();
  const history: VerificationHistoryEntry = {
    id: createId("verification"),
    customerId,
    decision,
    note,
    staffAccountId: actor.accountId,
    staffName: actor.name,
    createdAt: timestamp,
  };
  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) =>
        entry.id === customerId
          ? {
              ...entry,
              verificationStatus: statusByDecision[decision],
              updatedAt: timestamp,
            }
          : entry
      ),
      verificationHistory: [...state.verificationHistory, history],
    },
    activity(
      actor,
      "customer",
      customerId,
      "verification-decided",
      `Customer verification: ${decision}`,
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function linkPortalAccount(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string,
  portalAccount: { id: string; email: string; role: string }
): OpsMutation {
  const permissionError = denied(state, actor, "customer:edit");
  if (permissionError) return permissionError;
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");
  if (portalAccount.role !== "Vehicle Owner") {
    return failed(state, "Portal account must have the Vehicle Owner role");
  }
  if (normalizeEmail(portalAccount.email) !== normalizeEmail(customer.email)) {
    return failed(state, "Portal account email does not match customer email");
  }

  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) =>
        entry.id === customerId
          ? {
              ...entry,
              linkedAccountId: portalAccount.id,
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
    activity(
      actor,
      "customer",
      customerId,
      "portal-linked",
      "Portal account linked",
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function unlinkPortalAccount(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string
): OpsMutation {
  const permissionError = denied(state, actor, "customer:edit");
  if (permissionError) return permissionError;
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return failed(state, "Customer not found");

  const next = withActivity(
    {
      ...state,
      customers: state.customers.map((entry) => {
        if (entry.id !== customerId) return entry;
        const unlinked = { ...entry, updatedAt: nowIso() };
        delete unlinked.linkedAccountId;
        return unlinked;
      }),
    },
    activity(
      actor,
      "customer",
      customerId,
      "portal-unlinked",
      "Portal account unlinked",
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function addCustomerDocument(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string,
  input: Omit<
    CustomerDocument,
    "id" | "customerId" | "uploadedBy" | "uploadedAt"
  >
): OpsMutation {
  const permissionError = denied(state, actor, "customer:edit");
  if (permissionError) return permissionError;
  if (!state.customers.some((customer) => customer.id === customerId)) {
    return failed(state, "Customer not found");
  }
  if (
    input.vehicleId &&
    !state.vehicles.some(
      (vehicle) =>
        vehicle.id === input.vehicleId && vehicle.customerId === customerId
    )
  ) {
    return failed(state, "Vehicle does not belong to customer");
  }
  if (
    input.policyId &&
    !state.policies.some(
      (policy) =>
        policy.id === input.policyId && policy.customerId === customerId
    )
  ) {
    return failed(state, "Policy does not belong to customer");
  }

  const document: CustomerDocument = {
    ...input,
    id: createId("document"),
    customerId,
    uploadedBy: actor.accountId,
    uploadedAt: nowIso(),
  };
  const next = withActivity(
    { ...state, documents: [...state.documents, document] },
    activity(
      actor,
      "customer",
      customerId,
      "document-added",
      "Customer document added",
      customerId
    )
  );
  return { state: next, result: { ok: true, id: document.id } };
}

export function deleteCustomer(
  state: InsuranceOpsState,
  actor: OpsActor,
  customerId: string
): OpsMutation {
  const permissionError = denied(state, actor, "customer:manage-status");
  if (permissionError) return permissionError;
  if (!state.customers.some((customer) => customer.id === customerId)) {
    return failed(state, "Customer not found");
  }
  if (customerHasBlockingRelations(state, customerId)) {
    return failed(state, "Customer has related records");
  }

  const next = withActivity(
    {
      ...state,
      customers: state.customers.filter(
        (customer) => customer.id !== customerId
      ),
    },
    activity(
      actor,
      "customer",
      customerId,
      "deleted",
      "Customer deleted",
      customerId
    )
  );
  return { state: next, result: { ok: true, id: customerId } };
}

export function createVehicle(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: VehicleCreateInput
): OpsMutation {
  const permissionError = denied(state, actor, "vehicle:create");
  if (permissionError) return permissionError;
  if (!state.customers.some((customer) => customer.id === input.customerId)) {
    return failed(state, "Customer not found");
  }
  if (
    hasActiveOwnerConflict(
      state.vehicles,
      input,
      undefined,
      input.ownershipStartDate
    )
  ) {
    return failed(state, "Vehicle already has an active owner");
  }

  const timestamp = nowIso();
  const newVehicle: Vehicle = {
    ...input,
    registrationNumber: normalizePlate(input.registrationNumber),
    vin: normalizeVin(input.vin),
    id: createId("vehicle"),
    verificationStatus: "Pending",
    status: "Active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const next = withActivity(
    { ...state, vehicles: [...state.vehicles, newVehicle] },
    activity(
      actor,
      "vehicle",
      newVehicle.id,
      "created",
      "Vehicle created",
      newVehicle.customerId
    )
  );
  return { state: next, result: { ok: true, id: newVehicle.id } };
}

export function updateVehicle(
  state: InsuranceOpsState,
  actor: OpsActor,
  vehicleId: string,
  updates: VehicleUpdateInput
): OpsMutation {
  const permissionError = denied(state, actor, "vehicle:edit");
  if (permissionError) return permissionError;
  const current = state.vehicles.find((vehicle) => vehicle.id === vehicleId);
  if (!current) return failed(state, "Vehicle not found");
  const candidate = { ...current, ...updates };
  if (
    candidate.status === "Active" &&
    hasActiveOwnerConflict(
      state.vehicles,
      candidate,
      vehicleId,
      candidate.ownershipStartDate
    )
  ) {
    return failed(state, "Vehicle already has an active owner");
  }

  const updated: Vehicle = {
    ...candidate,
    registrationNumber: normalizePlate(candidate.registrationNumber),
    vin: normalizeVin(candidate.vin),
    updatedAt: nowIso(),
  };
  const next = withActivity(
    {
      ...state,
      vehicles: state.vehicles.map((entry) =>
        entry.id === vehicleId ? updated : entry
      ),
    },
    activity(
      actor,
      "vehicle",
      vehicleId,
      "updated",
      "Vehicle updated",
      current.customerId
    )
  );
  return { state: next, result: { ok: true, id: vehicleId } };
}

export function setVehicleStatus(
  state: InsuranceOpsState,
  actor: OpsActor,
  vehicleId: string,
  status: VehicleStatus
): OpsMutation {
  const permissionError = denied(state, actor, "vehicle:edit");
  if (permissionError) return permissionError;
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) return failed(state, "Vehicle not found");
  if (
    status === "Active" &&
    hasActiveOwnerConflict(
      state.vehicles,
      vehicle,
      vehicleId,
      vehicle.ownershipStartDate
    )
  ) {
    return failed(state, "Vehicle already has an active owner");
  }

  const next = withActivity(
    {
      ...state,
      vehicles: state.vehicles.map((entry) =>
        entry.id === vehicleId
          ? { ...entry, status, updatedAt: nowIso() }
          : entry
      ),
    },
    activity(
      actor,
      "vehicle",
      vehicleId,
      "status-changed",
      `Vehicle set to ${status}`,
      vehicle.customerId
    )
  );
  return { state: next, result: { ok: true, id: vehicleId } };
}

export function setVehicleVerificationStatus(
  state: InsuranceOpsState,
  actor: OpsActor,
  vehicleId: string,
  status: VehicleVerificationStatus
): OpsMutation {
  const permissionError = denied(state, actor, "vehicle:verify");
  if (permissionError) return permissionError;
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) return failed(state, "Vehicle not found");

  const next = withActivity(
    {
      ...state,
      vehicles: state.vehicles.map((entry) =>
        entry.id === vehicleId
          ? { ...entry, verificationStatus: status, updatedAt: nowIso() }
          : entry
      ),
    },
    activity(
      actor,
      "vehicle",
      vehicleId,
      "verification-changed",
      `Vehicle verification set to ${status}`,
      vehicle.customerId
    )
  );
  return { state: next, result: { ok: true, id: vehicleId } };
}

export function transferVehicle(
  state: InsuranceOpsState,
  actor: OpsActor,
  vehicleId: string,
  input: { toCustomerId: string; transferDate: string }
): OpsMutation {
  if (
    !actorHasPermission(actor, "vehicle:edit") ||
    !actorHasPermission(actor, "vehicle:create")
  ) {
    return failed(state, "Missing permission: vehicle:edit and vehicle:create");
  }
  const source = state.vehicles.find((vehicle) => vehicle.id === vehicleId);
  if (!source) return failed(state, "Vehicle not found");
  if (!state.customers.some((customer) => customer.id === input.toCustomerId)) {
    return failed(state, "Destination customer not found");
  }
  if (source.customerId === input.toCustomerId) {
    return failed(state, "Destination customer already owns this vehicle");
  }
  if (input.transferDate < source.ownershipStartDate) {
    return failed(state, "Transfer date precedes ownership start date");
  }
  if (sourceHasActivePolicies(state.policies, vehicleId)) {
    return failed(state, "Active policies must be resolved before transfer");
  }
  if (
    hasActiveOwnerConflict(
      state.vehicles,
      source,
      vehicleId,
      input.transferDate
    )
  ) {
    return failed(state, "Vehicle already has another active owner");
  }

  const timestamp = nowIso();
  const destination: Vehicle = {
    ...source,
    id: createId("vehicle"),
    customerId: input.toCustomerId,
    ownershipStartDate: input.transferDate,
    ownershipEndDate: undefined,
    verificationStatus: "Pending",
    status: "Active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  let next: InsuranceOpsState = {
    ...state,
    vehicles: [
      ...state.vehicles.map((vehicle) =>
        vehicle.id === vehicleId
          ? {
              ...vehicle,
              ownershipEndDate: input.transferDate,
              status: "Inactive" as const,
              updatedAt: timestamp,
            }
          : vehicle
      ),
      destination,
    ],
  };
  next = withActivity(
    next,
    activity(
      actor,
      "vehicle",
      vehicleId,
      "transferred-out",
      "Vehicle ownership ended",
      source.customerId,
      { newVehicleId: destination.id }
    )
  );
  next = withActivity(
    next,
    activity(
      actor,
      "vehicle",
      destination.id,
      "transferred-in",
      "Vehicle ownership transferred",
      destination.customerId,
      { priorVehicleId: vehicleId }
    )
  );
  return {
    state: next,
    result: { ok: true, id: destination.id, ids: [vehicleId, destination.id] },
  };
}

function policyOwnershipIsValid(
  state: InsuranceOpsState,
  policy: Pick<Policy, "customerId" | "vehicleId" | "startDate">
): boolean {
  const vehicle = state.vehicles.find(
    (entry) => entry.id === policy.vehicleId
  );
  return (
    vehicle !== undefined &&
    vehicle.customerId === policy.customerId &&
    isActiveOwnership(vehicle, policy.startDate)
  );
}

export function createPolicy(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: PolicyCreateInput
): OpsMutation {
  const permissionError = denied(state, actor, "policy:create");
  if (permissionError) return permissionError;
  if (!state.customers.some((customer) => customer.id === input.customerId)) {
    return failed(state, "Customer not found");
  }
  if (!policyOwnershipIsValid(state, input)) {
    return failed(state, "Customer does not own the vehicle on policy start");
  }
  if (input.endDate < input.startDate) {
    return failed(state, "Policy end date precedes start date");
  }

  const timestamp = nowIso();
  const newPolicy: Policy = {
    ...input,
    id: createId("policy"),
    status: "Draft",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const next = withActivity(
    { ...state, policies: [...state.policies, newPolicy] },
    activity(
      actor,
      "policy",
      newPolicy.id,
      "created",
      "Policy created",
      newPolicy.customerId
    )
  );
  return { state: next, result: { ok: true, id: newPolicy.id } };
}

export function updatePolicy(
  state: InsuranceOpsState,
  actor: OpsActor,
  policyId: string,
  updates: PolicyUpdateInput
): OpsMutation {
  const permissionError = denied(state, actor, "policy:edit");
  if (permissionError) return permissionError;
  const current = state.policies.find((policy) => policy.id === policyId);
  if (!current) return failed(state, "Policy not found");
  if (current.status !== "Draft" && current.status !== "Pending") {
    return failed(state, "Only Draft or Pending policies can be edited");
  }
  const candidate: Policy = { ...current, ...updates };
  if (candidate.endDate < candidate.startDate) {
    return failed(state, "Policy end date precedes start date");
  }
  if (!policyOwnershipIsValid(state, candidate)) {
    return failed(state, "Customer does not own the vehicle on policy start");
  }

  const next = withActivity(
    {
      ...state,
      policies: state.policies.map((policy) =>
        policy.id === policyId
          ? { ...candidate, updatedAt: nowIso() }
          : policy
      ),
    },
    activity(
      actor,
      "policy",
      policyId,
      "updated",
      "Policy updated",
      current.customerId
    )
  );
  return { state: next, result: { ok: true, id: policyId } };
}

export function submitPolicyForReview(
  state: InsuranceOpsState,
  actor: OpsActor,
  policyId: string
): OpsMutation {
  const permissionError = denied(state, actor, "policy:edit");
  if (permissionError) return permissionError;
  const current = state.policies.find((policy) => policy.id === policyId);
  if (!current) return failed(state, "Policy not found");
  if (current.status !== "Draft") {
    return failed(state, "Only Draft policies can be submitted for review");
  }

  const next = withActivity(
    {
      ...state,
      policies: state.policies.map((policy) =>
        policy.id === policyId
          ? { ...policy, status: "Pending", updatedAt: nowIso() }
          : policy
      ),
    },
    activity(
      actor,
      "policy",
      policyId,
      "submitted-for-review",
      "Policy application submitted for review",
      current.customerId
    )
  );
  return { state: next, result: { ok: true, id: policyId } };
}

function validSchedule(schedule: PremiumScheduleInput): boolean {
  const totalMinor = Math.round(schedule.totalPremium * 100);
  return (
    Number.isFinite(schedule.totalPremium) &&
    schedule.totalPremium > 0 &&
    Number.isInteger(schedule.installmentCount) &&
    schedule.installmentCount >= 1 &&
    totalMinor >= schedule.installmentCount &&
    schedule.currency.trim().length > 0 &&
    schedule.firstDueDate.length > 0 &&
    schedule.periodLabel.trim().length > 0
  );
}

export function activatePolicy(
  state: InsuranceOpsState,
  actor: OpsActor,
  policyId: string,
  schedule: PremiumScheduleInput
): OpsMutation {
  const permissionError = denied(state, actor, "policy:activate");
  if (permissionError) return permissionError;
  const current = state.policies.find((policy) => policy.id === policyId);
  if (!current) return failed(state, "Policy not found");
  if (current.status !== "Draft" && current.status !== "Pending") {
    return failed(state, "Only Draft or Pending policies can be activated");
  }
  const customer = state.customers.find(
    (entry) => entry.id === current.customerId
  );
  const vehicle = state.vehicles.find(
    (entry) => entry.id === current.vehicleId
  );
  if (customer?.verificationStatus !== "Verified") {
    return failed(state, "Customer must be Verified");
  }
  if (vehicle?.verificationStatus !== "Verified") {
    return failed(state, "Vehicle must be Verified");
  }
  if (!policyOwnershipIsValid(state, current)) {
    return failed(state, "Customer must actively own the vehicle");
  }
  if (!validSchedule(schedule)) {
    return failed(state, "A valid premium schedule is required");
  }
  if (
    hasOverlappingActivePolicy(
      state.policies,
      state.vehicles,
      { ...current, status: "Active" },
      policyId
    )
  ) {
    return failed(state, "An overlapping Active policy already exists");
  }

  const timestamp = nowIso();
  const invoices: Premium[] = splitPremiumSchedule(schedule).map(
    (installment, index) => ({
      id: createId("premium"),
      policyId,
      customerId: current.customerId,
      dueDate: installment.dueDate,
      amount: installment.amount,
      currency: schedule.currency,
      periodLabel: schedule.periodLabel,
      status: "Due",
      invoiceNumber: `${current.policyNumber}-INV-${String(index + 1).padStart(
        3,
        "0"
      )}`,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  );
  const next = withActivity(
    {
      ...state,
      policies: state.policies.map((policy) =>
        policy.id === policyId
          ? { ...policy, status: "Active", updatedAt: timestamp }
          : policy
      ),
      premiums: [...state.premiums, ...invoices],
    },
    activity(
      actor,
      "policy",
      policyId,
      "activated",
      "Policy activated",
      current.customerId,
      { premiumIds: invoices.map((invoice) => invoice.id).join(",") }
    )
  );
  return {
    state: next,
    result: { ok: true, id: policyId, ids: invoices.map((invoice) => invoice.id) },
  };
}

export function cancelPolicy(
  state: InsuranceOpsState,
  actor: OpsActor,
  policyId: string
): OpsMutation {
  const permissionError = denied(state, actor, "policy:cancel");
  if (permissionError) return permissionError;
  const current = state.policies.find((policy) => policy.id === policyId);
  if (!current) return failed(state, "Policy not found");
  if (
    current.status !== "Draft" &&
    current.status !== "Pending" &&
    current.status !== "Active"
  ) {
    return failed(
      state,
      "Only Draft, Pending, or Active policies can be cancelled"
    );
  }

  const next = withActivity(
    {
      ...state,
      policies: state.policies.map((policy) =>
        policy.id === policyId
          ? { ...policy, status: "Cancelled", updatedAt: nowIso() }
          : policy
      ),
    },
    activity(
      actor,
      "policy",
      policyId,
      "cancelled",
      "Policy cancelled",
      current.customerId
    )
  );
  return { state: next, result: { ok: true, id: policyId } };
}

export function createPremium(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: PremiumCreateInput
): OpsMutation {
  const permissionError = denied(state, actor, "premium:create");
  if (permissionError) return permissionError;
  const policy = state.policies.find((entry) => entry.id === input.policyId);
  if (!policy) return failed(state, "Policy not found");
  if (policy.status !== "Active") {
    return failed(state, "Premiums can only be created for Active policies");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return failed(state, "Premium amount must be greater than zero");
  }

  const timestamp = nowIso();
  const newPremium: Premium = {
    ...input,
    id: createId("premium"),
    customerId: policy.customerId,
    status: "Due",
    invoiceNumber: `${policy.policyNumber}-INV-${createId("manual")}`,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const next = withActivity(
    { ...state, premiums: [...state.premiums, newPremium] },
    activity(
      actor,
      "premium",
      newPremium.id,
      "created",
      "Premium created",
      newPremium.customerId
    )
  );
  return { state: next, result: { ok: true, id: newPremium.id } };
}

export function recordPremiumPayment(
  state: InsuranceOpsState,
  actor: OpsActor,
  premiumId: string,
  input: PaymentInput
): OpsMutation {
  const permissionError = denied(state, actor, "premium:record-payment");
  if (permissionError) return permissionError;
  const premium = state.premiums.find((entry) => entry.id === premiumId);
  if (!premium) return failed(state, "Premium not found");
  if (
    premium.status === "Paid" ||
    premium.status === "Waived" ||
    premium.status === "Cancelled"
  ) {
    return failed(state, `Cannot pay a ${premium.status} premium`);
  }
  if (!Number.isFinite(input.amount)) {
    return failed(state, "Payment amount must be greater than zero");
  }
  const amountMinor = Math.round(input.amount * 100);
  if (amountMinor < 1) {
    return failed(state, "Payment amount must be at least one minor unit");
  }
  const remaining = getPremiumBalanceRemaining(
    premium,
    state.paymentTransactions
  );
  const remainingMinor = Math.round(remaining * 100);
  if (amountMinor > remainingMinor) {
    return failed(state, "Payment exceeds remaining balance");
  }

  const transaction: PaymentTransaction = {
    id: createId("payment"),
    premiumId,
    amount: amountMinor / 100,
    currency: premium.currency,
    paymentReference: input.paymentReference,
    paidDate: input.paidDate,
    recordedBy: actor.accountId,
    createdAt: nowIso(),
  };
  const paidInFull = amountMinor === remainingMinor;
  const next = withActivity(
    {
      ...state,
      premiums: state.premiums.map((entry) =>
        entry.id === premiumId
          ? {
              ...entry,
              status: paidInFull ? ("Paid" as const) : ("Due" as const),
              paidDate: paidInFull ? input.paidDate : entry.paidDate,
              updatedAt: nowIso(),
            }
          : entry
      ),
      paymentTransactions: [...state.paymentTransactions, transaction],
    },
    activity(
      actor,
      "payment",
      transaction.id,
      "recorded",
      "Premium payment recorded",
      premium.customerId,
      { premiumId }
    )
  );
  return { state: next, result: { ok: true, id: transaction.id } };
}

function closePremium(
  state: InsuranceOpsState,
  actor: OpsActor,
  premiumId: string,
  permission: string,
  status: "Waived" | "Cancelled"
): OpsMutation {
  const permissionError = denied(state, actor, permission);
  if (permissionError) return permissionError;
  const premium = state.premiums.find((entry) => entry.id === premiumId);
  if (!premium) return failed(state, "Premium not found");
  const paidMinor = Math.round(
    getPremiumAmountPaid(premiumId, state.paymentTransactions) * 100
  );
  if (premium.status === "Paid" || paidMinor >= Math.round(premium.amount * 100)) {
    return failed(state, "A fully Paid premium cannot be changed");
  }
  if (premium.status === "Waived" || premium.status === "Cancelled") {
    return failed(state, `Premium is already ${premium.status}`);
  }

  const next = withActivity(
    {
      ...state,
      premiums: state.premiums.map((entry) =>
        entry.id === premiumId
          ? { ...entry, status, updatedAt: nowIso() }
          : entry
      ),
    },
    activity(
      actor,
      "premium",
      premiumId,
      status === "Waived" ? "waived" : "cancelled",
      `Premium ${status.toLowerCase()}`,
      premium.customerId
    )
  );
  return { state: next, result: { ok: true, id: premiumId } };
}

export function waivePremium(
  state: InsuranceOpsState,
  actor: OpsActor,
  premiumId: string
): OpsMutation {
  return closePremium(state, actor, premiumId, "premium:waive", "Waived");
}

export function cancelPremium(
  state: InsuranceOpsState,
  actor: OpsActor,
  premiumId: string
): OpsMutation {
  return closePremium(state, actor, premiumId, "premium:cancel", "Cancelled");
}

export function normalizePoliciesOnRead(
  state: InsuranceOpsState,
  today: string
): InsuranceOpsState {
  let changed = false;
  const policies = state.policies.map((policy) => {
    const status = derivePolicyStatus(policy, today);
    if (status === policy.status) return policy;
    changed = true;
    return { ...policy, status };
  });
  return changed ? { ...state, policies } : state;
}

export type AccidentCreateInput = {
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
  driver: AccidentPerson;
  otherParties?: AccidentPerson[];
  witnesses?: AccidentPerson[];
  involvedVehicles: AccidentInvolvedVehicle[];
  policeReportRef?: string;
  anotherPartyInvolved: boolean;
};

export type AccidentUpdateInput = Partial<AccidentCreateInput>;

function nextAccidentReference(state: InsuranceOpsState): string {
  const year = new Date().getFullYear();
  const prefix = `ACC-${year}-`;
  let max = 0;
  for (const accident of state.accidents) {
    if (!accident.referenceNumber.startsWith(prefix)) continue;
    const n = Number(accident.referenceNumber.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

function validateAccidentInput(
  state: InsuranceOpsState,
  input: AccidentCreateInput
): string | undefined {
  if (!input.reportingCustomerId.trim()) {
    return "Reporting customer is required.";
  }
  if (
    !state.customers.some(
      (customer) => customer.id === input.reportingCustomerId
    )
  ) {
    return "Reporting customer not found.";
  }
  if (!input.accidentDate.trim()) return "Accident date is required.";
  if (!input.accidentTime.trim()) return "Accident time is required.";
  if (!input.location.trim()) return "Accident location is required.";
  if (!input.region.trim()) return "Region is required.";
  if (!input.city.trim()) return "City is required.";
  if (!input.accidentType) return "Accident type is required.";
  if (!input.description.trim() || input.description.trim().length < 15) {
    return "Description must be at least 15 characters.";
  }
  if (!input.driver?.name?.trim()) return "Driver name is required.";
  if (!input.involvedVehicles.length) {
    return "At least one involved vehicle is required.";
  }
  for (const vehicle of input.involvedVehicles) {
    if (!vehicle.registrationNumber.trim()) {
      return "Each involved vehicle needs a registration number.";
    }
    if (
      vehicle.vehicleId &&
      !state.vehicles.some((entry) => entry.id === vehicle.vehicleId)
    ) {
      return `Linked vehicle ${vehicle.vehicleId} was not found.`;
    }
  }
  return undefined;
}

export function createAccident(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: AccidentCreateInput
): OpsMutation {
  const permissionError = denied(state, actor, "accident:create");
  if (permissionError) return permissionError;

  const validationError = validateAccidentInput(state, input);
  if (validationError) return failed(state, validationError);

  const timestamp = nowIso();
  const accident: Accident = {
    id: createId("accident"),
    referenceNumber: nextAccidentReference(state),
    accidentDate: input.accidentDate,
    accidentTime: input.accidentTime,
    location: input.location.trim(),
    region: input.region.trim(),
    city: input.city.trim(),
    roadDescription: input.roadDescription.trim(),
    accidentType: input.accidentType,
    description: input.description.trim(),
    weatherConditions: input.weatherConditions?.trim() || undefined,
    roadConditions: input.roadConditions?.trim() || undefined,
    reportingCustomerId: input.reportingCustomerId,
    driver: {
      name: input.driver.name.trim(),
      phone: input.driver.phone?.trim() || undefined,
      licenseNumber: input.driver.licenseNumber?.trim() || undefined,
      notes: input.driver.notes?.trim() || undefined,
    },
    otherParties: (input.otherParties ?? [])
      .filter((person) => person.name.trim())
      .map((person) => ({
        name: person.name.trim(),
        phone: person.phone?.trim() || undefined,
        licenseNumber: person.licenseNumber?.trim() || undefined,
        notes: person.notes?.trim() || undefined,
      })),
    witnesses: (input.witnesses ?? [])
      .filter((person) => person.name.trim())
      .map((person) => ({
        name: person.name.trim(),
        phone: person.phone?.trim() || undefined,
        notes: person.notes?.trim() || undefined,
      })),
    involvedVehicles: input.involvedVehicles.map((vehicle) => ({
      vehicleId: vehicle.vehicleId || undefined,
      registrationNumber: vehicle.registrationNumber.trim().toUpperCase(),
      ownerCustomerId: vehicle.ownerCustomerId || undefined,
      notes: vehicle.notes?.trim() || undefined,
    })),
    policeReportRef: input.policeReportRef?.trim() || undefined,
    anotherPartyInvolved: input.anotherPartyInvolved,
    status: "Submitted",
    attachments: [],
    createdBy: actor.accountId,
    updatedBy: actor.accountId,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const next = withActivity(
    { ...state, accidents: [...state.accidents, accident] },
    activity(
      actor,
      "accident",
      accident.id,
      "created",
      `Accident ${accident.referenceNumber} registered`,
      accident.reportingCustomerId
    )
  );
  return { state: next, result: { ok: true, id: accident.id } };
}

export function updateAccident(
  state: InsuranceOpsState,
  actor: OpsActor,
  accidentId: string,
  updates: AccidentUpdateInput
): OpsMutation {
  const permissionError = denied(state, actor, "accident:edit");
  if (permissionError) return permissionError;

  const existing = state.accidents.find((entry) => entry.id === accidentId);
  if (!existing) return failed(state, "Accident not found");
  if (existing.status === "Closed") {
    return failed(state, "Closed accidents cannot be edited.");
  }

  const merged: AccidentCreateInput = {
    accidentDate: updates.accidentDate ?? existing.accidentDate,
    accidentTime: updates.accidentTime ?? existing.accidentTime,
    location: updates.location ?? existing.location,
    region: updates.region ?? existing.region,
    city: updates.city ?? existing.city,
    roadDescription: updates.roadDescription ?? existing.roadDescription,
    accidentType: updates.accidentType ?? existing.accidentType,
    description: updates.description ?? existing.description,
    weatherConditions:
      updates.weatherConditions !== undefined
        ? updates.weatherConditions
        : existing.weatherConditions,
    roadConditions:
      updates.roadConditions !== undefined
        ? updates.roadConditions
        : existing.roadConditions,
    reportingCustomerId:
      updates.reportingCustomerId ?? existing.reportingCustomerId,
    driver: updates.driver ?? existing.driver,
    otherParties: updates.otherParties ?? existing.otherParties,
    witnesses: updates.witnesses ?? existing.witnesses,
    involvedVehicles: updates.involvedVehicles ?? existing.involvedVehicles,
    policeReportRef:
      updates.policeReportRef !== undefined
        ? updates.policeReportRef
        : existing.policeReportRef,
    anotherPartyInvolved:
      updates.anotherPartyInvolved ?? existing.anotherPartyInvolved,
  };

  const validationError = validateAccidentInput(state, merged);
  if (validationError) return failed(state, validationError);

  const timestamp = nowIso();
  const accidents = state.accidents.map((entry) =>
    entry.id === accidentId
      ? {
          ...entry,
          ...merged,
          location: merged.location.trim(),
          region: merged.region.trim(),
          city: merged.city.trim(),
          roadDescription: merged.roadDescription.trim(),
          description: merged.description.trim(),
          weatherConditions: merged.weatherConditions?.trim() || undefined,
          roadConditions: merged.roadConditions?.trim() || undefined,
          policeReportRef: merged.policeReportRef?.trim() || undefined,
          driver: {
            name: merged.driver.name.trim(),
            phone: merged.driver.phone?.trim() || undefined,
            licenseNumber: merged.driver.licenseNumber?.trim() || undefined,
            notes: merged.driver.notes?.trim() || undefined,
          },
          otherParties: (merged.otherParties ?? [])
            .filter((person) => person.name.trim())
            .map((person) => ({
              name: person.name.trim(),
              phone: person.phone?.trim() || undefined,
              licenseNumber: person.licenseNumber?.trim() || undefined,
              notes: person.notes?.trim() || undefined,
            })),
          witnesses: (merged.witnesses ?? [])
            .filter((person) => person.name.trim())
            .map((person) => ({
              name: person.name.trim(),
              phone: person.phone?.trim() || undefined,
              notes: person.notes?.trim() || undefined,
            })),
          involvedVehicles: merged.involvedVehicles.map((vehicle) => ({
            vehicleId: vehicle.vehicleId || undefined,
            registrationNumber: vehicle.registrationNumber.trim().toUpperCase(),
            ownerCustomerId: vehicle.ownerCustomerId || undefined,
            notes: vehicle.notes?.trim() || undefined,
          })),
          updatedBy: actor.accountId,
          updatedAt: timestamp,
        }
      : entry
  );

  const next = withActivity(
    { ...state, accidents },
    activity(
      actor,
      "accident",
      accidentId,
      "updated",
      `Accident ${existing.referenceNumber} updated`,
      existing.reportingCustomerId
    )
  );
  return { state: next, result: { ok: true, id: accidentId } };
}

const ACCIDENT_STATUS_TRANSITIONS: Record<AccidentStatus, AccidentStatus[]> = {
  Submitted: ["Under Review", "Additional Information Required", "Closed"],
  "Under Review": [
    "Additional Information Required",
    "Reviewed",
    "Closed",
  ],
  "Additional Information Required": ["Under Review", "Closed"],
  Reviewed: ["Closed", "Under Review"],
  Closed: [],
};

export function setAccidentStatus(
  state: InsuranceOpsState,
  actor: OpsActor,
  accidentId: string,
  status: AccidentStatus,
  note?: string
): OpsMutation {
  const permissionError = denied(state, actor, "accident:review");
  if (permissionError) return permissionError;

  const existing = state.accidents.find((entry) => entry.id === accidentId);
  if (!existing) return failed(state, "Accident not found");
  if (existing.status === status) {
    return failed(state, "Accident already has that status.");
  }
  if (!ACCIDENT_STATUS_TRANSITIONS[existing.status].includes(status)) {
    return failed(
      state,
      `Cannot move accident from ${existing.status} to ${status}.`
    );
  }

  const timestamp = nowIso();
  const accidents = state.accidents.map((entry) =>
    entry.id === accidentId
      ? { ...entry, status, updatedBy: actor.accountId, updatedAt: timestamp }
      : entry
  );
  const next = withActivity(
    { ...state, accidents },
    activity(
      actor,
      "accident",
      accidentId,
      "status_changed",
      `Accident ${existing.referenceNumber} set to ${status}`,
      existing.reportingCustomerId,
      note?.trim() ? { note: note.trim() } : undefined
    )
  );
  return { state: next, result: { ok: true, id: accidentId } };
}

export function addAccidentAttachment(
  state: InsuranceOpsState,
  actor: OpsActor,
  accidentId: string,
  input: Omit<AccidentAttachment, "id" | "uploadedBy" | "uploadedAt">
): OpsMutation {
  const permissionError = denied(state, actor, "accident:edit");
  if (permissionError) return permissionError;

  const existing = state.accidents.find((entry) => entry.id === accidentId);
  if (!existing) return failed(state, "Accident not found");
  if (existing.status === "Closed") {
    return failed(state, "Cannot add documents to a closed accident.");
  }
  if (!input.fileName.trim()) return failed(state, "File name is required.");

  const attachment: AccidentAttachment = {
    id: createId("accident-file"),
    fileName: input.fileName.trim(),
    fileType: input.fileType,
    sizeBytes: input.sizeBytes,
    category: input.category.trim() || "Other supporting documents",
    storageRef: input.storageRef,
    uploadedBy: actor.accountId,
    uploadedAt: nowIso(),
  };

  const accidents = state.accidents.map((entry) =>
    entry.id === accidentId
      ? {
          ...entry,
          attachments: [...entry.attachments, attachment],
          updatedBy: actor.accountId,
          updatedAt: nowIso(),
        }
      : entry
  );
  const next = withActivity(
    { ...state, accidents },
    activity(
      actor,
      "accident",
      accidentId,
      "attachment_added",
      `Evidence uploaded: ${attachment.fileName}`,
      existing.reportingCustomerId,
      { attachmentId: attachment.id, category: attachment.category }
    )
  );
  return { state: next, result: { ok: true, id: attachment.id } };
}

export const CLAIM_CURRENCIES: ClaimCurrency[] = ["USD", "ETB", "EUR"];

export const OPEN_CLAIM_STATUSES: ClaimStatus[] = [
  "Draft",
  "Submitted",
  "Under Review",
  "Assigned",
  "Assessment Pending",
  "Investigation Pending",
  "Additional Information Required",
  "Approved",
  "Partially Approved",
  "Settlement Pending",
];

export function isOpenClaimStatus(status: ClaimStatus): boolean {
  return OPEN_CLAIM_STATUSES.includes(status);
}

function hasStaffClaimScope(permissions: string[]): boolean {
  return [
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:approve",
    "claim:assign",
  ].some((permission) => permissions.includes(permission));
}

export function linkedCustomerIdForAccount(
  state: InsuranceOpsState,
  accountId: string
): string | undefined {
  return state.customers.find((customer) => customer.linkedAccountId === accountId)
    ?.id;
}

export function canCallerViewClaim(
  state: InsuranceOpsState,
  claim: Claim,
  actor: OpsActor
): boolean {
  if (!actorHasPermission(actor, "claim:view")) return false;
  if (hasStaffClaimScope(actor.permissions)) return true;
  const linkedCustomerId = linkedCustomerIdForAccount(state, actor.accountId);
  return linkedCustomerId !== undefined && claim.customerId === linkedCustomerId;
}

export function listVisibleClaims(
  state: InsuranceOpsState,
  actor: OpsActor
): Claim[] {
  return state.claims.filter((claim) => canCallerViewClaim(state, claim, actor));
}

export function findOpenClaimsForTriplet(
  state: InsuranceOpsState,
  accidentId: string,
  policyId: string,
  vehicleId: string
): Claim[] {
  return state.claims.filter(
    (claim) =>
      isOpenClaimStatus(claim.status) &&
      claim.accidentId === accidentId &&
      claim.policyId === policyId &&
      claim.vehicleId === vehicleId
  );
}

export type ClaimCreateInput = {
  accidentId: string;
  policyId: string;
  vehicleId: string;
  submittedAt: string;
  description: string;
  damageType: string;
  requestedCompensation?: number;
  currency?: ClaimCurrency;
  attachments?: Omit<ClaimAttachment, "id" | "uploadedBy" | "uploadedAt">[];
};

function nextClaimReference(
  state: InsuranceOpsState,
  submittedAt: string
): string {
  const year = Number(submittedAt.slice(0, 4));
  const prefix = `CLM-${Number.isFinite(year) ? year : new Date().getFullYear()}-`;
  let max = 0;
  for (const claim of state.claims) {
    if (!claim.referenceNumber.startsWith(prefix)) continue;
    const n = Number(claim.referenceNumber.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

function isEligiblePolicyForAccidentDate(
  policy: Policy,
  accidentDate: string
): boolean {
  if (accidentDate < policy.startDate || accidentDate > policy.endDate) {
    return false;
  }
  if (policy.status === "Active") return true;
  if (policy.status === "Expired") return true;
  return false;
}

function buildCoverageSnapshot(
  state: InsuranceOpsState,
  policy: Policy
): ClaimCoverageSnapshot {
  const insurer = state.insuranceCompanies.find(
    (company) => company.id === policy.insuranceCompanyId
  );
  return {
    policyNumber: policy.policyNumber,
    productType: policy.productType,
    startDate: policy.startDate,
    endDate: policy.endDate,
    sumInsured: policy.sumInsured,
    deductible: policy.deductible,
    coverageDetails: policy.coverageDetails,
    insurerName: insurer?.name,
  };
}

export function createClaim(
  state: InsuranceOpsState,
  actor: OpsActor,
  input: ClaimCreateInput
): OpsMutation {
  const permissionError = denied(state, actor, "claim:create");
  if (permissionError) return permissionError;

  const accident = state.accidents.find((entry) => entry.id === input.accidentId);
  if (!accident) return failed(state, "Accident not found.");
  if (accident.status !== "Reviewed") {
    return failed(state, "Only Reviewed accidents can be used to register a claim.");
  }

  const policy = state.policies.find((entry) => entry.id === input.policyId);
  if (!policy) return failed(state, "Policy not found.");

  const vehicle = state.vehicles.find((entry) => entry.id === input.vehicleId);
  if (!vehicle) return failed(state, "Vehicle not found.");

  if (policy.customerId !== accident.reportingCustomerId) {
    return failed(state, "Policy customer must match the accident reporting customer.");
  }
  if (policy.vehicleId !== input.vehicleId) {
    return failed(state, "Selected vehicle must be the policy insured vehicle.");
  }
  if (vehicle.customerId !== accident.reportingCustomerId) {
    return failed(state, "Vehicle owner must match the accident reporting customer.");
  }
  const linkedOnAccident = accident.involvedVehicles.some(
    (entry) => entry.vehicleId === input.vehicleId
  );
  if (!linkedOnAccident) {
    return failed(state, "Selected vehicle must be linked on the accident.");
  }
  if (!isEligiblePolicyForAccidentDate(policy, accident.accidentDate)) {
    return failed(
      state,
      "Policy is not eligible for the accident date. Draft, Pending, and Cancelled policies are ineligible."
    );
  }

  if (!input.submittedAt.trim()) {
    return failed(state, "Submission date is required.");
  }
  if (input.submittedAt < accident.accidentDate) {
    return failed(state, "Submission date cannot precede the accident date.");
  }
  const description = input.description.trim();
  if (description.length < 10) {
    return failed(state, "Claim description must be at least 10 characters.");
  }
  const damageType = input.damageType.trim();
  if (!damageType) return failed(state, "Damage type is required.");

  if (input.requestedCompensation !== undefined) {
    if (!Number.isFinite(input.requestedCompensation) || input.requestedCompensation < 0) {
      return failed(state, "Requested compensation must be zero or greater.");
    }
    if (!input.currency || !CLAIM_CURRENCIES.includes(input.currency)) {
      return failed(state, "Currency is required when compensation is provided.");
    }
  } else if (input.currency) {
    return failed(state, "Currency is only allowed when compensation is provided.");
  }

  const timestamp = nowIso();
  const claimId = createId("claim");
  const referenceNumber = nextClaimReference(state, input.submittedAt);
  const decision: ClaimDecision = {
    id: createId("claim-decision"),
    action: "registered",
    fromStatus: null,
    toStatus: "Submitted",
    note: "",
    actorAccountId: actor.accountId,
    actorName: actor.name,
    createdAt: timestamp,
  };

  const attachments: ClaimAttachment[] = (input.attachments ?? []).map(
    (attachment) => ({
      ...attachment,
      id: createId("claim-file"),
      uploadedBy: actor.accountId,
      uploadedAt: timestamp,
    })
  );

  const claim: Claim = {
    id: claimId,
    referenceNumber,
    accidentId: accident.id,
    customerId: accident.reportingCustomerId,
    vehicleId: input.vehicleId,
    policyId: policy.id,
    accidentDate: accident.accidentDate,
    submittedAt: input.submittedAt,
    description,
    damageType,
    requestedCompensation: input.requestedCompensation,
    currency: input.requestedCompensation !== undefined ? input.currency : undefined,
    coverageSnapshot: buildCoverageSnapshot(state, policy),
    attachments,
    status: "Submitted",
    decisions: [decision],
    createdBy: actor.accountId,
    updatedBy: actor.accountId,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const next = withActivity(
    { ...state, claims: [...state.claims, claim] },
    {
      ...activity(
        actor,
        "claim",
        claimId,
        "created",
        `Claim ${referenceNumber} registered`,
        accident.reportingCustomerId
      ),
      createdAt: timestamp,
    }
  );
  return { state: next, result: { ok: true, id: claimId } };
}
