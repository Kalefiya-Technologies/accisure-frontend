import { describe, expect, test } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import type {
  Customer,
  InsuranceOpsState,
  Policy,
  Vehicle,
} from "@/app/lib/insurance-ops-types";
import {
  buildPolicyListRows,
  canRenewPolicyStatus,
  coverageBadgeLabel,
  listActiveOwnershipVehiclesForCustomer,
  listCustomerPolicies,
} from "./policy-list-core";

const customer: Customer = {
  id: "customer-demo-001",
  firstName: "Amina",
  lastName: "Tesfaye",
  email: "amina@example.com",
  phone: "+251911000001",
  address: "Bole",
  region: "Addis Ababa",
  city: "Addis Ababa",
  identificationType: "National ID",
  identificationNumber: "ID-1",
  verificationStatus: "Verified",
  accountStatus: "Active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const vehicle: Vehicle = {
  id: "vehicle-demo-001",
  customerId: "customer-demo-001",
  registrationNumber: "ACC-1001",
  make: "Toyota",
  model: "Corolla",
  year: 2022,
  color: "White",
  vehicleType: "Private",
  ownershipStartDate: "2024-01-01",
  verificationStatus: "Verified",
  status: "Active",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const policy: Policy = {
  id: "policy-demo-001",
  policyNumber: "POL-ACC-1001",
  customerId: "customer-demo-001",
  vehicleId: "vehicle-demo-001",
  insuranceCompanyId: "insurer-demo-001",
  productType: "Comprehensive",
  coverageDetails: "Cover",
  sumInsured: 20000,
  deductible: 400,
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  status: "Active",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};

function listState(
  overrides: Partial<InsuranceOpsState> = {}
): InsuranceOpsState {
  const seed = createInsuranceOpsSeed();
  return {
    ...seed,
    customers: [customer],
    vehicles: [vehicle],
    policies: [policy],
    ...overrides,
  };
}

describe("canRenewPolicyStatus", () => {
  test("allows Active and Expired policies only", () => {
    expect(canRenewPolicyStatus("Active")).toBe(true);
    expect(canRenewPolicyStatus("Expired")).toBe(true);
    expect(canRenewPolicyStatus("Draft")).toBe(false);
    expect(canRenewPolicyStatus("Pending")).toBe(false);
    expect(canRenewPolicyStatus("Cancelled")).toBe(false);
  });
});

describe("listActiveOwnershipVehiclesForCustomer", () => {
  test("returns only active ownership vehicles for the customer", () => {
    const seed = listState();
    const state = {
      ...seed,
      vehicles: [
        ...seed.vehicles,
        {
          id: "vehicle-inactive-001",
          customerId: "customer-demo-001",
          registrationNumber: "ACC-INACTIVE",
          make: "Nissan",
          model: "Leaf",
          year: 2020,
          color: "White",
          vehicleType: "Private" as const,
          ownershipStartDate: "2024-01-01",
          ownershipEndDate: "2025-01-01",
          verificationStatus: "Verified" as const,
          status: "Inactive" as const,
          createdAt: "2024-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    };

    const vehicles = listActiveOwnershipVehiclesForCustomer(
      state,
      "customer-demo-001",
      "2026-12-03"
    );

    expect(vehicles.map((vehicle) => vehicle.id)).toEqual([
      "vehicle-demo-001",
    ]);
  });
});

describe("policy list coverage badges", () => {
  test("marks seeded active in-window policy as effective", () => {
    const rows = buildPolicyListRows(listState(), "2026-12-03");
    const seeded = rows.find((row) => row.policy.id === "policy-demo-001");
    expect(seeded?.isEffective).toBe(true);
    expect(coverageBadgeLabel(true)).toBe("Effective coverage");
  });

  test("lists policies for a customer", () => {
    const rows = listCustomerPolicies(
      listState(),
      "customer-demo-001",
      "2026-12-03"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].policy.policyNumber).toBe("POL-ACC-1001");
  });
});
