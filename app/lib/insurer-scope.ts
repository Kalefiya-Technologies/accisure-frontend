import { isInsurerWorkspaceRole } from "@/app/lib/auth-core";
import type { UserRole } from "@/app/lib/auth-types";
import type {
  Accident,
  AccidentInvolvedVehicle,
  AccidentPerson,
  ActivityEvent,
  Claim,
  Customer,
  InsuranceOpsState,
  Policy,
  Premium,
  Vehicle,
} from "@/app/lib/insurance-ops-types";

const PLATFORM_INSURER = "ALL_INSURERS";
export const PLATFORM_DENY_SCOPE = "__platform_no_insurer_scope__";
const EXTERNAL_ROLES = new Set([
  "Vehicle Owner",
  "Insurer Applicant",
  "Garage Manager",
  "Salvage Buyer",
  "Traffic Police Admin",
  "Traffic Police",
  "Accident Investigator",
  "Assessor Firm Admin",
  "Independent Assessor",
  "Authority",
]);
const MASKED_PARTICIPANT = "Insured elsewhere";
const MASKED_VEHICLE = "Other vehicle";

export interface ScopeActor {
  accountId: string;
  insurerId?: string;
  roles?: string[];
}

export interface RecoveryCounterparty {
  insurerId: string;
  counterpartyName: string;
  counterpartyDetails: string;
}

interface SessionTenant {
  accountId: string;
  insurerId?: string;
  roles: string[];
}

let sessionTenant: SessionTenant | null = null;

export function syncSessionTenant(
  user: { id: string; insurerId?: string; roles?: string[]; role?: string } | null
): void {
  if (!user) {
    sessionTenant = null;
    return;
  }
  const roles = user.roles?.length ? user.roles : user.role ? [user.role] : [];
  sessionTenant = {
    accountId: user.id,
    insurerId: user.insurerId,
    roles,
  };
}

function resolvedActor(actor: ScopeActor): ScopeActor {
  if (actor.insurerId || (actor.roles && actor.roles.length > 0)) return actor;
  if (!sessionTenant || sessionTenant.accountId !== actor.accountId) return actor;
  return {
    accountId: actor.accountId,
    insurerId: sessionTenant.insurerId,
    roles: sessionTenant.roles,
  };
}

/** Insurer id that limits this staff member. Platform-only actors match no insurer. */
export function staffInsurerId(actor: ScopeActor): string | undefined {
  const resolved = resolvedActor(actor);
  const roles = resolved.roles ?? [];
  const platformOnly =
    roles.length > 0 &&
    roles.every((role) => role === "Platform Administrator" || role === "System Administrator");
  if (platformOnly) return PLATFORM_DENY_SCOPE;
  const insurerId = resolved.insurerId?.trim();
  const workspaceStaff = roles.some((role) => isInsurerWorkspaceRole(role as UserRole));
  if (workspaceStaff && (!insurerId || insurerId === PLATFORM_INSURER)) {
    return PLATFORM_DENY_SCOPE;
  }
  if (!insurerId || insurerId === PLATFORM_INSURER) return undefined;
  if (roles.length > 0 && roles.every((role) => EXTERNAL_ROLES.has(role))) {
    return undefined;
  }
  return insurerId;
}

export function recordVisibleToStaff(
  actor: ScopeActor,
  recordInsurerId: string | undefined
): boolean {
  const scope = staffInsurerId(actor);
  if (!scope) return true;
  return Boolean(recordInsurerId) && recordInsurerId === scope;
}

export function policyInsurerId(
  state: InsuranceOpsState,
  policyId: string | undefined
): string | undefined {
  if (!policyId) return undefined;
  return state.policies.find((policy) => policy.id === policyId)?.insuranceCompanyId;
}

export function claimInsurerId(
  state: InsuranceOpsState,
  claimId: string | undefined
): string | undefined {
  if (!claimId) return undefined;
  const claim = state.claims.find((entry) => entry.id === claimId);
  return policyInsurerId(state, claim?.policyId);
}

function customerIdsForInsurer(state: InsuranceOpsState, insurerId: string): Set<string> {
  return new Set(
    state.policies
      .filter((policy) => policy.insuranceCompanyId === insurerId)
      .map((policy) => policy.customerId)
  );
}

function vehicleIdsForInsurer(state: InsuranceOpsState, insurerId: string): Set<string> {
  return new Set(
    state.policies
      .filter((policy) => policy.insuranceCompanyId === insurerId)
      .map((policy) => policy.vehicleId)
  );
}

export function insurerIdsForAccident(
  state: InsuranceOpsState,
  accident: Accident
): Set<string> {
  const ids = new Set<string>();
  const customerIds = new Set<string>([accident.reportingCustomerId]);
  for (const vehicle of accident.involvedVehicles) {
    if (vehicle.ownerCustomerId) customerIds.add(vehicle.ownerCustomerId);
  }
  for (const policy of state.policies) {
    const vehicleLinked = accident.involvedVehicles.some(
      (vehicle) => vehicle.vehicleId && vehicle.vehicleId === policy.vehicleId
    );
    if (customerIds.has(policy.customerId) || vehicleLinked) {
      if (policy.insuranceCompanyId) ids.add(policy.insuranceCompanyId);
    }
  }
  for (const claim of state.claims) {
    if (claim.accidentId !== accident.id) continue;
    const insurerId = policyInsurerId(state, claim.policyId);
    if (insurerId) ids.add(insurerId);
  }
  return ids;
}

export function accidentVisibleToInsurer(
  state: InsuranceOpsState,
  accident: Accident,
  insurerId: string | undefined
): boolean {
  // Reports that carry `access` come from the API, which already scoped them to this company.
  if (!insurerId || accident.access) return true;
  return insurerIdsForAccident(state, accident).has(insurerId);
}

function customerName(state: InsuranceOpsState, customerId: string): string {
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return "";
  return `${customer.firstName} ${customer.lastName}`.trim().toLowerCase();
}

function maskPerson(person: AccidentPerson): AccidentPerson {
  return { name: MASKED_PARTICIPANT };
}

function maskVehicle(_vehicle: AccidentInvolvedVehicle): AccidentInvolvedVehicle {
  return {
    registrationNumber: MASKED_VEHICLE,
    detailsWithheld: true,
  };
}

export type PresentedAccident = Accident & { reportingCustomerVisible: boolean };

export function presentAccident(
  state: InsuranceOpsState,
  accident: Accident,
  insurerId: string | undefined
): PresentedAccident {
  if (accident.access) {
    return { ...accident, reportingCustomerVisible: accident.access === "Owner" };
  }
  if (!insurerId) {
    return { ...accident, reportingCustomerVisible: true };
  }
  const customers = customerIdsForInsurer(state, insurerId);
  const vehicles = vehicleIdsForInsurer(state, insurerId);
  const names = new Set(
    [...customers].map((customerId) => customerName(state, customerId)).filter(Boolean)
  );
  const keepPerson = (person: AccidentPerson) =>
    names.has(person.name.trim().toLowerCase());
  const reportingCustomerVisible = customers.has(accident.reportingCustomerId);
  return {
    ...accident,
    reportingCustomerVisible,
    driver: reportingCustomerVisible ? accident.driver : maskPerson(accident.driver),
    otherParties: accident.otherParties.map((person) =>
      keepPerson(person) ? person : maskPerson(person)
    ),
    witnesses: accident.witnesses.map((person) => ({ name: person.name })),
    involvedVehicles: accident.involvedVehicles.map((vehicle) => {
      const ownVehicle = Boolean(vehicle.vehicleId && vehicles.has(vehicle.vehicleId));
      const ownOwner = Boolean(
        vehicle.ownerCustomerId && customers.has(vehicle.ownerCustomerId)
      );
      return ownVehicle || ownOwner ? vehicle : maskVehicle(vehicle);
    }),
  };
}

export function isRealInsurerScope(scope: string | undefined): scope is string {
  return Boolean(scope && scope !== PLATFORM_DENY_SCOPE);
}

export function customerVisibleToInsurer(
  state: InsuranceOpsState,
  customer: Customer,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  if (customer.insurerId === insurerId) return true;
  return state.policies.some(
    (policy) =>
      policy.customerId === customer.id &&
      policy.insuranceCompanyId === insurerId
  );
}

export function vehicleVisibleToInsurer(
  state: InsuranceOpsState,
  vehicle: Vehicle,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  if (vehicle.insurerId === insurerId) return true;
  if (
    state.policies.some(
      (policy) =>
        policy.vehicleId === vehicle.id &&
        policy.insuranceCompanyId === insurerId
    )
  ) {
    return true;
  }
  const owner = state.customers.find(
    (customer) => customer.id === vehicle.customerId
  );
  return owner ? customerVisibleToInsurer(state, owner, insurerId) : false;
}

export function policyVisibleToInsurer(
  policy: Policy,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  return policy.insuranceCompanyId === insurerId;
}

export function premiumVisibleToInsurer(
  state: InsuranceOpsState,
  premium: Premium,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  return policyInsurerId(state, premium.policyId) === insurerId;
}

export function claimVisibleToInsurer(
  state: InsuranceOpsState,
  claim: Claim,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  return policyInsurerId(state, claim.policyId) === insurerId;
}

export function activityVisibleToInsurer(
  state: InsuranceOpsState,
  event: ActivityEvent,
  insurerId: string | undefined
): boolean {
  if (!insurerId) return true;
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  if (event.meta?.insurerId) return event.meta.insurerId === insurerId;
  if (event.entityType === "policy") {
    return policyInsurerId(state, event.entityId) === insurerId;
  }
  if (event.entityType === "claim") {
    return claimInsurerId(state, event.entityId) === insurerId;
  }
  if (event.entityType === "premium") {
    const premium = state.premiums.find((p) => p.id === event.entityId);
    return premium ? premiumVisibleToInsurer(state, premium, insurerId) : false;
  }
  if (event.entityType === "payment") {
    const tx = state.paymentTransactions.find((t) => t.id === event.entityId);
    const premium = tx
      ? state.premiums.find((p) => p.id === tx.premiumId)
      : undefined;
    return premium ? premiumVisibleToInsurer(state, premium, insurerId) : false;
  }
  if (event.entityType === "accident") {
    const accident = state.accidents.find((a) => a.id === event.entityId);
    return accident ? accidentVisibleToInsurer(state, accident, insurerId) : false;
  }
  if (event.entityType === "vehicle") {
    const vehicle = state.vehicles.find((v) => v.id === event.entityId);
    return vehicle ? vehicleVisibleToInsurer(state, vehicle, insurerId) : false;
  }
  if (event.customerId) {
    const customer = state.customers.find((c) => c.id === event.customerId);
    return customer
      ? customerVisibleToInsurer(state, customer, insurerId)
      : false;
  }
  return false;
}

export function scopeOpsStateForInsurer(
  state: InsuranceOpsState,
  insurerId: string | undefined
): InsuranceOpsState {
  if (!insurerId) return state;

  const customers = state.customers.filter((customer) =>
    customerVisibleToInsurer(state, customer, insurerId)
  );
  const customerIds = new Set(customers.map((customer) => customer.id));
  const vehicles = state.vehicles.filter((vehicle) =>
    vehicleVisibleToInsurer(state, vehicle, insurerId)
  );
  const policies = state.policies.filter((policy) =>
    policyVisibleToInsurer(policy, insurerId)
  );
  const policyIds = new Set(policies.map((policy) => policy.id));
  const premiums = state.premiums.filter((premium) =>
    policyIds.has(premium.policyId)
  );
  const premiumIds = new Set(premiums.map((premium) => premium.id));
  const paymentTransactions = state.paymentTransactions.filter((tx) =>
    premiumIds.has(tx.premiumId)
  );
  const documents = state.documents.filter(
    (doc) =>
      customerIds.has(doc.customerId) &&
      (!doc.policyId || policyIds.has(doc.policyId))
  );
  const verificationHistory = state.verificationHistory.filter((entry) =>
    customerIds.has(entry.customerId)
  );
  const insuranceCompanies =
    insurerId === PLATFORM_DENY_SCOPE
      ? []
      : state.insuranceCompanies.filter((company) => company.id === insurerId);
  const accidents = state.accidents
    .filter((accident) => accidentVisibleToInsurer(state, accident, insurerId))
    .map((accident) => presentAccident(state, accident, insurerId));
  const claims = state.claims.filter((claim) =>
    claimVisibleToInsurer(state, claim, insurerId)
  );
  const activityEvents = state.activityEvents.filter((event) =>
    activityVisibleToInsurer(state, event, insurerId)
  );

  return {
    ...state,
    customers,
    vehicles,
    policies,
    premiums,
    paymentTransactions,
    documents,
    verificationHistory,
    activityEvents,
    insuranceCompanies,
    accidents,
    claims,
  };
}

export function evidenceVisibleToStaff(
  state: InsuranceOpsState,
  item: { insurerId?: string; claimId?: string },
  actor: ScopeActor
): boolean {
  const scope = staffInsurerId(actor);
  if (!scope) return true;
  if (item.insurerId) return item.insurerId === scope;
  if (item.claimId) return claimInsurerId(state, item.claimId) === scope;
  return true;
}

export function recoveryCounterpartyFor(
  record: RecoveryCounterparty,
  actor: ScopeActor
): { counterpartyName: string; counterpartyDetails: string } | undefined {
  if (!recordVisibleToStaff(actor, record.insurerId)) return undefined;
  return {
    counterpartyName: record.counterpartyName,
    counterpartyDetails: record.counterpartyDetails,
  };
}
