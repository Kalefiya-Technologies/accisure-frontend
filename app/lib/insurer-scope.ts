import { isInsurerWorkspaceRole } from "@/app/lib/auth-core";
import type { UserRole } from "@/app/lib/auth-types";
import type {
  Accident,
  AccidentInvolvedVehicle,
  AccidentPerson,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";

const PLATFORM_INSURER = "ALL_INSURERS";
const PLATFORM_DENY_SCOPE = "__platform_no_insurer_scope__";
const EXTERNAL_ROLES = new Set([
  "Vehicle Owner",
  "Insurer Applicant",
  "Garage Manager",
  "Traffic Police",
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
  if (!insurerId) return true;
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
