import { describe, expect, it } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import {
  ACTIVE_POLICY_TRANSFER_ERROR,
  buildVehicleListRows,
  filterVehicleListRows,
  isActivePolicyTransferError,
  listCustomerVehicles,
  listRelatedOwnershipRecords,
  sortVehicleListRows,
} from "./vehicle-list-core";

describe("vehicle list helpers", () => {
  it("builds rows with owner names and policy counts", () => {
    const rows = buildVehicleListRows(createInsuranceOpsSeed());
    const mayaVehicle = rows.find(
      (row) => row.vehicle.id === "vehicle-demo-001"
    );
    const jonahVehicle = rows.find(
      (row) => row.vehicle.id === "vehicle-demo-002"
    );

    expect(mayaVehicle?.ownerName).toBe("Maya Lin");
    expect(mayaVehicle?.policyCount).toBe(1);
    expect(jonahVehicle?.ownerName).toBe("Jonah Okafor");
    expect(jonahVehicle?.policyCount).toBe(0);
  });

  it("lists only vehicles for a customer", () => {
    const rows = listCustomerVehicles(
      createInsuranceOpsSeed(),
      "customer-demo-002"
    );
    expect(rows.map((row) => row.vehicle.id)).toEqual(["vehicle-demo-002"]);
  });

  it("filters by query, verification, and status", () => {
    const rows = buildVehicleListRows(createInsuranceOpsSeed());

    expect(
      filterVehicleListRows(rows, {
        query: "ACC-2098",
        verificationStatus: "Pending",
        vehicleStatus: "Active",
      }).map((row) => row.vehicle.id)
    ).toEqual(["vehicle-demo-002"]);

    expect(
      filterVehicleListRows(rows, {
        query: "ACC-2098",
        verificationStatus: "Verified",
        vehicleStatus: "All",
      })
    ).toEqual([]);
  });

  it("sorts filtered rows before paging", () => {
    const rows = buildVehicleListRows(createInsuranceOpsSeed());
    const expanded = Array.from({ length: 10 }, (_, index) => ({
      ...rows[index % rows.length],
      vehicle: {
        ...rows[index % rows.length].vehicle,
        id: `vehicle-${String(10 - index).padStart(2, "0")}`,
      },
    }));

    const firstPage = sortVehicleListRows(
      expanded,
      (row) => row.vehicle.id,
      "asc"
    ).slice(0, 8);

    expect(firstPage.map((row) => row.vehicle.id)).toEqual([
      "vehicle-01",
      "vehicle-02",
      "vehicle-03",
      "vehicle-04",
      "vehicle-05",
      "vehicle-06",
      "vehicle-07",
      "vehicle-08",
    ]);
  });

  it("recognizes the active-policy transfer error message", () => {
    expect(isActivePolicyTransferError(ACTIVE_POLICY_TRANSFER_ERROR)).toBe(
      true
    );
    expect(isActivePolicyTransferError("other")).toBe(false);
  });

  it("lists related ownership records for the same physical vehicle", () => {
    const seed = createInsuranceOpsSeed();
    const current = seed.vehicles[0];
    const prior = {
      ...current,
      id: "vehicle-prior-001",
      customerId: "customer-demo-002",
      ownershipStartDate: "2024-01-01",
      ownershipEndDate: "2025-06-01",
      status: "Inactive" as const,
    };
    const unrelated = {
      ...seed.vehicles[1],
      id: "vehicle-other-001",
    };
    const state = {
      ...seed,
      vehicles: [current, prior, unrelated],
    };

    expect(
      listRelatedOwnershipRecords(state, current).map((entry) => entry.id)
    ).toEqual(["vehicle-prior-001"]);
  });
});
