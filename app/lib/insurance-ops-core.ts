import type {
  Customer,
  InsuranceOpsState,
  OpsActor,
  PaymentTransaction,
  Policy,
  PolicyStatus,
  Premium,
  PremiumScheduleInput,
  PremiumStatus,
  Vehicle,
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
    state.accidentRefs.some((accident) => accident.customerId === customerId) ||
    state.claimRefs.some((claim) => claim.customerId === customerId)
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
