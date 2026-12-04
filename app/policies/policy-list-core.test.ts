import { describe, expect, test } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import {
  buildPolicyListRows,
  coverageBadgeLabel,
  listActiveOwnershipVehiclesForCustomer,
  listCustomerPolicies,
} from "./policy-list-core";

describe("listActiveOwnershipVehiclesForCustomer", () => {
  test("returns only active ownership vehicles for the customer", () => {
    const seed = createInsuranceOpsSeed();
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
    const rows = buildPolicyListRows(createInsuranceOpsSeed(), "2026-12-03");
    const seeded = rows.find((row) => row.policy.id === "policy-demo-001");
    expect(seeded?.isEffective).toBe(true);
    expect(coverageBadgeLabel(true)).toBe("Effective coverage");
  });

  test("lists policies for a customer", () => {
    const rows = listCustomerPolicies(
      createInsuranceOpsSeed(),
      "customer-demo-001",
      "2026-12-03"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].policy.policyNumber).toBe("POL-ACC-1001");
  });
});
