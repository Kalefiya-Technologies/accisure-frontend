import {
  CLAIM_CURRENCIES,
  findOpenClaimsForTriplet,
  listEligiblePoliciesForClaim,
  listEligibleVehiclesForClaim,
  type ClaimCreateInput,
} from "@/app/lib/insurance-ops-core";
import type { ClaimCurrency, InsuranceOpsState } from "@/app/lib/insurance-ops-types";

export type ClaimFormValues = {
  accidentId: string;
  policyId: string;
  vehicleId: string;
  submittedAt: string;
  description: string;
  damageType: string;
  requestedCompensation: string;
  currency: string;
  duplicateAcknowledged: boolean;
};

export function emptyClaimFormValues(
  defaults?: Partial<ClaimFormValues>
): ClaimFormValues {
  return {
    accidentId: "",
    policyId: "",
    vehicleId: "",
    submittedAt: "",
    description: "",
    damageType: "",
    requestedCompensation: "",
    currency: "",
    duplicateAcknowledged: false,
    ...defaults,
  };
}

export function accidentPrefillMessage(
  state: InsuranceOpsState,
  accidentId: string | null
): string | null {
  if (!accidentId) return null;
  const accident = state.accidents.find((entry) => entry.id === accidentId);
  if (!accident) {
    return "That accident was not found. Select a Reviewed accident to continue.";
  }
  if (accident.access === "Involved") {
    return "This accident was reported by another insurer and cannot be used to register a claim.";
  }
  if (accident.status !== "Reviewed") {
    return `Accident ${accident.referenceNumber} cannot be used because it is ${accident.status}. Only Reviewed accidents are eligible.`;
  }
  return null;
}

export function resolvePrefillAccidentId(
  state: InsuranceOpsState,
  accidentId: string | null
): string {
  if (!accidentId) return "";
  const accident = state.accidents.find((entry) => entry.id === accidentId);
  return accident?.status === "Reviewed" && accident.access !== "Involved"
    ? accident.id
    : "";
}

export function toClaimCreatePayload(
  values: ClaimFormValues
): ClaimCreateInput | string {
  if (!values.accidentId) return "Select a Reviewed accident.";
  if (!values.policyId) return "Select an eligible policy.";
  if (!values.vehicleId) return "Select the insured vehicle linked on the accident.";
  if (!values.submittedAt.trim()) return "Submission date is required.";
  if (!values.description.trim() || values.description.trim().length < 10) {
    return "Claim description must be at least 10 characters.";
  }
  if (!values.damageType.trim()) return "Damage type is required.";

  const compensationText = values.requestedCompensation.trim();
  let requestedCompensation: number | undefined;
  let currency: ClaimCurrency | undefined;
  if (compensationText) {
    requestedCompensation = Number(compensationText);
    if (!Number.isFinite(requestedCompensation) || requestedCompensation < 0) {
      return "Requested compensation must be zero or greater.";
    }
    if (!CLAIM_CURRENCIES.includes(values.currency as ClaimCurrency)) {
      return "Currency is required when compensation is provided.";
    }
    currency = values.currency as ClaimCurrency;
  }

  return {
    accidentId: values.accidentId,
    policyId: values.policyId,
    vehicleId: values.vehicleId,
    submittedAt: values.submittedAt,
    description: values.description.trim(),
    damageType: values.damageType.trim(),
    requestedCompensation,
    currency,
  };
}

export function openDuplicateClaims(
  state: InsuranceOpsState,
  values: ClaimFormValues
) {
  if (!values.accidentId || !values.policyId || !values.vehicleId) return [];
  return findOpenClaimsForTriplet(
    state,
    values.accidentId,
    values.policyId,
    values.vehicleId
  );
}

export function canSubmitWithDuplicates(
  state: InsuranceOpsState,
  values: ClaimFormValues
): boolean {
  const duplicates = openDuplicateClaims(state, values);
  return duplicates.length === 0 || values.duplicateAcknowledged;
}

export function defaultVehicleForPolicy(
  state: InsuranceOpsState,
  accidentId: string,
  policyId: string
): string {
  return listEligibleVehiclesForClaim(state, accidentId, policyId)[0]?.id ?? "";
}

export function defaultPolicyForAccident(
  state: InsuranceOpsState,
  accidentId: string
): string {
  const policies = listEligiblePoliciesForClaim(state, accidentId);
  return policies.length === 1 ? policies[0].id : "";
}
