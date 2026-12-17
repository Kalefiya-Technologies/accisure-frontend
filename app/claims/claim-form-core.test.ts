import { describe, expect, it } from "vitest";
import { createClaim } from "@/app/lib/insurance-ops-core";
import type { InsuranceOpsState, OpsActor } from "@/app/lib/insurance-ops-types";
import {
  accidentPrefillMessage,
  canSubmitWithDuplicates,
  emptyClaimFormValues,
  resolvePrefillAccidentId,
  toClaimCreatePayload,
} from "./claim-form-core";

const staff: OpsActor = {
  accountId: "USR-2001",
  name: "Elena Rostova",
  permissions: ["claim:create", "claim:view"],
};

/** Same demo rows as the claim core tests. The shared seed is an empty baseline. */
function createInsuranceOpsSeed(): InsuranceOpsState {
  const stamp = "2026-10-12T09:00:00.000Z";
  return {
    version: 4,
    customers: [
      {
        id: "customer-demo-001",
        firstName: "Maya",
        lastName: "Lin",
        email: "owner@accisure.com",
        phone: "15552014401",
        address: "18 Cedar Avenue",
        region: "Central",
        city: "Fairview",
        identificationType: "Driver License",
        identificationNumber: "DL-ACC-1001",
        verificationStatus: "Verified",
        accountStatus: "Active",
        linkedAccountId: "USR-1001",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    vehicles: [
      {
        id: "vehicle-demo-001",
        customerId: "customer-demo-001",
        registrationNumber: "ACC-1042",
        make: "Toyota",
        model: "RAV4",
        year: 2023,
        color: "Silver",
        vehicleType: "Private",
        ownershipStartDate: "2025-08-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    policies: [
      {
        id: "policy-demo-001",
        policyNumber: "POL-ACC-1001",
        customerId: "customer-demo-001",
        vehicleId: "vehicle-demo-001",
        insuranceCompanyId: "insurer-demo-001",
        productType: "Comprehensive",
        coverageDetails: "Comprehensive motor cover",
        sumInsured: 32000,
        deductible: 500,
        currency: "ETB",
        startDate: "2026-08-01",
        endDate: "2027-07-31",
        status: "Active",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    premiums: [],
    paymentTransactions: [],
    documents: [],
    verificationHistory: [],
    activityEvents: [],
    insuranceCompanies: [{ id: "insurer-demo-001", name: "Harbor Mutual" }],
    accidents: [
      {
        id: "accident-demo-001",
        referenceNumber: "ACC-2026-001",
        accidentDate: "2026-11-20",
        accidentTime: "14:35",
        location: "Cedar Avenue & 4th Street",
        region: "Central",
        city: "Fairview",
        roadDescription: "Signalized intersection",
        accidentType: "Rear-End Collision",
        description: "Stopped at a red light and struck from behind.",
        reportingCustomerId: "customer-demo-001",
        driver: { name: "Maya Lin" },
        otherParties: [],
        witnesses: [],
        involvedVehicles: [
          {
            vehicleId: "vehicle-demo-001",
            registrationNumber: "ACC-1042",
            ownerCustomerId: "customer-demo-001",
          },
        ],
        anotherPartyInvolved: true,
        status: "Reviewed",
        attachments: [],
        createdBy: "USR-2001",
        updatedBy: "USR-2001",
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: "accident-demo-002",
        referenceNumber: "ACC-2026-002",
        accidentDate: "2026-12-01",
        accidentTime: "08:10",
        location: "Riverton Industrial Park",
        region: "North",
        city: "Riverton",
        roadDescription: "Private parking aisle",
        accidentType: "Parking / Stationary Impact",
        description: "Door struck while parked.",
        reportingCustomerId: "customer-demo-001",
        driver: { name: "Maya Lin" },
        otherParties: [],
        witnesses: [],
        involvedVehicles: [],
        anotherPartyInvolved: false,
        status: "Submitted",
        attachments: [],
        createdBy: "USR-2001",
        updatedBy: "USR-2001",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    claims: [],
  };
}

describe("claim form helpers", () => {
  it("preselects a known Reviewed accident and rejects unknown or ineligible ids", () => {
    const state = createInsuranceOpsSeed();
    expect(resolvePrefillAccidentId(state, "accident-demo-001")).toBe(
      "accident-demo-001"
    );
    expect(resolvePrefillAccidentId(state, "accident-demo-002")).toBe("");
    expect(resolvePrefillAccidentId(state, "missing")).toBe("");
    expect(accidentPrefillMessage(state, "accident-demo-002")).toContain(
      "Submitted"
    );
    expect(accidentPrefillMessage(state, "missing")).toContain("not found");
  });

  it("rejects an Involved accident as a prefill", () => {
    const state = createInsuranceOpsSeed();
    const involved = {
      ...state,
      accidents: state.accidents.map((accident) =>
        accident.id === "accident-demo-001"
          ? { ...accident, access: "Involved" as const, status: "Reviewed" as const }
          : accident
      ),
    };
    expect(resolvePrefillAccidentId(involved, "accident-demo-001")).toBe("");
    expect(accidentPrefillMessage(involved, "accident-demo-001")).toContain(
      "reported by another insurer"
    );
  });

  it("requires currency with compensation and accepts zero", () => {
    const values = emptyClaimFormValues({
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Rear bumper damage after a reviewed accident.",
      damageType: "Rear-End Collision",
      requestedCompensation: "0",
      currency: "USD",
    });
    expect(toClaimCreatePayload(values)).toMatchObject({
      requestedCompensation: 0,
      currency: "USD",
    });
    expect(
      toClaimCreatePayload({ ...values, currency: "" })
    ).toBe("Currency is required when compensation is provided.");
  });

  it("shows open duplicates but still allows registration after acknowledgement", () => {
    const seeded = createInsuranceOpsSeed();
    const created = createClaim(seeded, staff, {
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Rear bumper damage after a reviewed accident.",
      damageType: "Rear-End Collision",
    });
    const values = emptyClaimFormValues({
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Second claim for the same accident and policy.",
      damageType: "Rear-End Collision",
    });
    expect(canSubmitWithDuplicates(created.state, values)).toBe(false);
    expect(
      canSubmitWithDuplicates(created.state, {
        ...values,
        duplicateAcknowledged: true,
      })
    ).toBe(true);
  });
});
