import { describe, expect, it } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import { createClaim } from "@/app/lib/insurance-ops-core";
import type { Claim, InsuranceOpsState, OpsActor } from "@/app/lib/insurance-ops-types";
import {
  buildClaimListRows,
  clampClaimListPage,
  filterClaimListRows,
  sortClaimListRows,
} from "./claim-list-core";

const staff: OpsActor = {
  accountId: "USR-2001",
  name: "Elena Rostova",
  permissions: ["claim:create", "claim:view"],
};

function stateWithClaim(
  overrides: Partial<Claim> = {}
): InsuranceOpsState {
  const seeded = createInsuranceOpsSeed();
  const created = createClaim(seeded, staff, {
    accidentId: "accident-demo-001",
    policyId: "policy-demo-001",
    vehicleId: "vehicle-demo-001",
    submittedAt: "2026-11-22",
    description: "Rear bumper damage claim after reviewed accident.",
    damageType: "Rear-End Collision",
  });
  const claim = { ...created.state.claims[0], ...overrides };
  return { ...created.state, claims: [claim] };
}

describe("claim list helpers", () => {
  it("builds rows with linked names and identifiers", () => {
    const rows = buildClaimListRows(stateWithClaim());
    expect(rows).toHaveLength(1);
    expect(rows[0].customerName).toContain("Maya");
    expect(rows[0].customerMissing).toBe(false);
    expect(rows[0].plate).toBe("ACC-1042");
    expect(rows[0].vehicleExists).toBe(true);
    expect(rows[0].policyNumber).toBe("POL-ACC-1001");
    expect(rows[0].policyExists).toBe(true);
    expect(rows[0].accidentReference).toBe("ACC-2026-001");
  });

  it("does not break when customer, vehicle, or policy records are missing", () => {
    const state = stateWithClaim();
    state.customers = [];
    state.vehicles = [];
    state.policies = [];
    const [row] = buildClaimListRows(state);
    expect(row.customerName).toBe("customer-demo-001");
    expect(row.customerMissing).toBe(true);
    expect(row.vehicleExists).toBe(false);
    expect(row.plate).toBe("ACC-1042");
    expect(row.policyExists).toBe(false);
    expect(row.policyNumber).toBe("POL-ACC-1001");
  });

  it("searches case-insensitively across claim number, customer, plate, policy, and accident", () => {
    const rows = buildClaimListRows(stateWithClaim());
    expect(filterClaimListRows(rows, { query: "clm-2026", status: "All" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "maya", status: "All" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "acc-1042", status: "All" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "pol-acc", status: "All" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "acc-2026-001", status: "All" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "missing", status: "All" })).toHaveLength(0);
  });

  it("filters by status", () => {
    const rows = buildClaimListRows(stateWithClaim());
    expect(filterClaimListRows(rows, { query: "", status: "Submitted" })).toHaveLength(1);
    expect(filterClaimListRows(rows, { query: "", status: "Closed" })).toHaveLength(0);
  });

  it("defaults to submission date descending then claim number", () => {
    const state = stateWithClaim();
    const first = state.claims[0];
    state.claims = [
      { ...first, id: "c-a", referenceNumber: "CLM-2026-002", submittedAt: "2026-11-22" },
      { ...first, id: "c-b", referenceNumber: "CLM-2026-001", submittedAt: "2026-11-22" },
      { ...first, id: "c-c", referenceNumber: "CLM-2026-003", submittedAt: "2026-11-23" },
    ];
    const sorted = sortClaimListRows(buildClaimListRows(state), null, "desc");
    expect(sorted.map((row) => row.claim.referenceNumber)).toEqual([
      "CLM-2026-003",
      "CLM-2026-002",
      "CLM-2026-001",
    ]);
  });

  it("clamps the current page when filters reduce the page count", () => {
    expect(clampClaimListPage(4, 8, 8)).toBe(1);
    expect(clampClaimListPage(3, 20, 8)).toBe(3);
    expect(clampClaimListPage(0, 20, 8)).toBe(1);
  });
});
