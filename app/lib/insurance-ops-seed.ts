import type { InsuranceOpsState } from "./insurance-ops-types";

/** Empty baseline used by tests that need a blank ops snapshot. */
export const INSURANCE_OPS_SEED: InsuranceOpsState = {
  version: 4,
  customers: [],
  vehicles: [],
  policies: [],
  premiums: [],
  paymentTransactions: [],
  documents: [],
  verificationHistory: [],
  activityEvents: [],
  insuranceCompanies: [],
  accidents: [],
  claims: [],
};

export function createInsuranceOpsSeed(): InsuranceOpsState {
  return JSON.parse(JSON.stringify(INSURANCE_OPS_SEED)) as InsuranceOpsState;
}
