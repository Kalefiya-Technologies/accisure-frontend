import { describe, expect, it } from "vitest";
import {
  accidentVisibleToInsurer,
  presentAccident,
  recordVisibleToStaff,
  scopeOpsStateForInsurer,
  staffInsurerId,
} from "./insurer-scope";
import {
  canCallerViewClaim,
  createClaim,
  createCustomer,
  createPolicy,
  createVehicle,
  syncInsuranceCompanies,
} from "./insurance-ops-core";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "./insurance-ops-test-seed";
import {
  EMPTY_WORKFLOW,
  createPremiumRule,
  createSettlement,
  scopeWorkflowForInsurer,
} from "./staff-workflow-core";
import { createRepairRequest } from "./repair-operations-core";
import type { Accident, OpsActor } from "./insurance-ops-types";

function makeStaffActor(accountId: string, insurerId: string): OpsActor {
  return {
    accountId,
    name: accountId,
    insurerId,
    roles: ["Insurance Officer"],
    permissions: [
      "customer:view",
      "customer:create",
      "customer:edit",
      "vehicle:view",
      "vehicle:create",
      "policy:view",
      "policy:create",
      "policy:activate",
      "claim:view",
      "claim:create",
      "accident:view",
    ],
  };
}

describe("insurer workspace separation", () => {
  it("keeps each insurer workspace on its own records", () => {
    const harbor = {
      accountId: "officer",
      insurerId: "insurer-demo-001",
      roles: ["Insurance Officer"],
    };
    expect(recordVisibleToStaff(harbor, "insurer-demo-001")).toBe(true);
    expect(recordVisibleToStaff(harbor, "insurer-demo-002")).toBe(false);
  });

  it("does not let a workspace see every insurer when no workspace is assigned", () => {
    const unassigned = {
      accountId: "officer",
      roles: ["Insurance Officer"],
    };
    expect(staffInsurerId(unassigned)).not.toBeUndefined();
    expect(recordVisibleToStaff(unassigned, "insurer-demo-001")).toBe(false);
    expect(recordVisibleToStaff(unassigned, "insurer-demo-002")).toBe(false);
  });

  it("does not give the platform a tenant that can read insurer records", () => {
    const platform = {
      accountId: "USR-1004",
      insurerId: "ALL_INSURERS",
      roles: ["Platform Administrator"],
    };
    expect(recordVisibleToStaff(platform, "insurer-demo-001")).toBe(false);
    expect(recordVisibleToStaff(platform, "insurer-demo-002")).toBe(false);
  });

  it("isolates customers, vehicles, policies, claims, and activity across any onboarded insurance company", () => {
    const synced = syncInsuranceCompanies(createInsuranceOpsSeed(), [
      { id: "insurer-nyala", name: "Nyala Assurance S.C." },
    ]);
    const nyalaOfficer = makeStaffActor("USR-NYALA-1", "insurer-nyala");
    const harborOfficer = makeStaffActor("USR-HARBOR-1", "insurer-demo-001");

    const custRes = createCustomer(synced.state, nyalaOfficer, {
      firstName: "Abebe",
      lastName: "Tadesse",
      email: "abebe@nyala-client.et",
      phone: "251911000123",
      address: "Bole Road",
      region: "Addis Ababa",
      city: "Addis Ababa",
      identificationType: "National ID",
      identificationNumber: "NID-NYALA-1",
    });
    expect(custRes.result.ok).toBe(true);
    const createdCustomerId = custRes.result.ok ? custRes.result.id! : "";

    const vehRes = createVehicle(custRes.state, nyalaOfficer, {
      customerId: createdCustomerId,
      registrationNumber: "AA-3-90112",
      make: "Suzuki",
      model: "Dzire",
      year: 2024,
      color: "Blue",
      vehicleType: "Private",
      ownershipStartDate: "2026-01-01",
    });
    expect(vehRes.result.ok).toBe(true);
    const createdVehicleId = vehRes.result.ok ? vehRes.result.id! : "";

    // Harbor officer cannot create a policy for Nyala's customer or write a policy under Nyala
    const crossCompanyAttempt = createPolicy(vehRes.state, harborOfficer, {
      policyNumber: "POL-CROSS-1",
      customerId: createdCustomerId,
      vehicleId: createdVehicleId,
      insuranceCompanyId: "insurer-nyala",
      productType: "Comprehensive",
      coverageDetails: "Cross company attempt",
      sumInsured: 15000,
      deductible: 500,
      startDate: "2026-08-01",
      endDate: "2027-07-31",
    });
    expect(crossCompanyAttempt.result.ok).toBe(false);

    const nyalaPolicy = createPolicy(vehRes.state, nyalaOfficer, {
      policyNumber: "POL-NYALA-001",
      customerId: createdCustomerId,
      vehicleId: createdVehicleId,
      insuranceCompanyId: "insurer-nyala",
      productType: "Comprehensive",
      coverageDetails: "Nyala comprehensive",
      sumInsured: 25000,
      deductible: 500,
      startDate: "2026-08-01",
      endDate: "2027-07-31",
    });
    expect(nyalaPolicy.result.ok).toBe(true);

    // Claim created under Harbor's policy is invisible to Nyala
    const harborClaim = createClaim(nyalaPolicy.state, harborOfficer, {
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Rear bumper impact at signalized intersection.",
      damageType: "Rear-End Collision",
    });
    expect(harborClaim.result.ok).toBe(true);
    const claim = harborClaim.state.claims[0];
    expect(canCallerViewClaim(harborClaim.state, claim, harborOfficer)).toBe(true);
    expect(canCallerViewClaim(harborClaim.state, claim, nyalaOfficer)).toBe(false);

    // Scoped views only contain each company's own records
    const nyalaView = scopeOpsStateForInsurer(harborClaim.state, "insurer-nyala");
    expect(nyalaView.customers.map((c) => c.id)).toEqual([createdCustomerId]);
    expect(nyalaView.vehicles.map((v) => v.id)).toEqual([createdVehicleId]);
    expect(nyalaView.policies.map((p) => p.policyNumber)).toEqual(["POL-NYALA-001"]);
    expect(nyalaView.claims).toHaveLength(0);
    expect(nyalaView.insuranceCompanies.map((c) => c.id)).toEqual(["insurer-nyala"]);

    const harborView = scopeOpsStateForInsurer(harborClaim.state, "insurer-demo-001");
    expect(harborView.customers.some((c) => c.id === createdCustomerId)).toBe(false);
    expect(harborView.policies.some((p) => p.policyNumber === "POL-NYALA-001")).toBe(false);
    expect(harborView.claims).toHaveLength(1);
    expect(harborView.insuranceCompanies.map((c) => c.id)).toEqual(["insurer-demo-001"]);
  });

  it("isolates operational workflows (repairs, settlements, rules) per insurer", () => {
    const ops = createInsuranceOpsSeed();
    let workflow = EMPTY_WORKFLOW;
    workflow = createSettlement(workflow, "USR-1002", {
      claimId: "CLM-1",
      kind: "Cash in lieu",
      amount: "1200",
      breakdown: "Bumper",
      payee: "Maya Lin",
      insurerId: "insurer-demo-001",
    }).state;
    workflow = createPremiumRule(workflow, "USR-NYALA", {
      name: "Nyala Comprehensive",
      productType: "Motor",
      coverageType: "Comprehensive",
      vehicleCategory: "Private",
      vehicleUsage: "Personal",
      effectiveDate: "2026-01-01",
      effectiveEndDate: "",
      baseRate: "3",
      rateType: "Percentage",
      deductible: "500",
      deductibleType: "Fixed amount",
      riskLoading: "",
      discountConditions: "",
      minimumPremium: "",
      maximumPremium: "",
      description: "Nyala demo rule",
      insurerId: "insurer-nyala",
    }).state;
    workflow = createRepairRequest(workflow, "USR-NYALA", {
      claimId: "CLM-2",
      assessmentId: "AI-1",
      vehicle: "Suzuki Dzire",
      owner: "Abebe",
      damageSummary: "Front bumper",
      insurerId: "insurer-nyala",
    }).state;

    const harborWorkflow = scopeWorkflowForInsurer(workflow, ops, "insurer-demo-001");
    expect(harborWorkflow.settlements).toHaveLength(1);
    expect(harborWorkflow.premiumRules).toHaveLength(0);
    expect(harborWorkflow.repairs).toHaveLength(0);

    const nyalaWorkflow = scopeWorkflowForInsurer(workflow, ops, "insurer-nyala");
    expect(nyalaWorkflow.settlements).toHaveLength(0);
    expect(nyalaWorkflow.premiumRules).toHaveLength(1);
    expect(nyalaWorkflow.repairs).toHaveLength(1);
  });
});

describe("accident reports from the server", () => {
  const report: Accident = {
    id: "accident-1",
    referenceNumber: "ACC-2026-00001",
    accidentDate: "2026-12-10",
    accidentTime: "08:30",
    location: "Bole Road",
    region: "Addis Ababa",
    city: "Addis Ababa",
    roadDescription: "",
    accidentType: "Rear-End Collision",
    description: "Rear bumper damage at the junction.",
    reportingCustomerId: "customer-1",
    driver: { name: "Abebe Kebede", phone: "+251911000099" },
    otherParties: [],
    witnesses: [],
    involvedVehicles: [{ registrationNumber: "AA-3-12345" }],
    anotherPartyInvolved: false,
    status: "Submitted",
    attachments: [],
    createdBy: "u-1",
    updatedBy: "u-1",
    createdAt: "2026-12-14T09:00:00.000Z",
    updatedAt: "2026-12-14T09:00:00.000Z",
  };

  it("shows server reports exactly as the API scoped them", () => {
    const state = createInsuranceOpsSeed();
    const owned = { ...report, access: "Owner" as const };
    const shared = {
      ...report,
      id: "accident-2",
      reportingCustomerId: "",
      access: "Involved" as const,
    };

    expect(accidentVisibleToInsurer(state, owned, "company-a")).toBe(true);
    expect(accidentVisibleToInsurer(state, shared, "company-a")).toBe(true);
    expect(presentAccident(state, owned, "company-a")).toEqual({
      ...owned,
      reportingCustomerVisible: true,
    });
    expect(presentAccident(state, shared, undefined)).toEqual({
      ...shared,
      reportingCustomerVisible: false,
    });
  });

  it("still scopes and masks browser demo reports", () => {
    const state = createInsuranceOpsSeed();

    expect(accidentVisibleToInsurer(state, report, "company-a")).toBe(false);
    expect(presentAccident(state, report, "company-a").driver).toEqual({
      name: "Insured elsewhere",
    });
  });
});
