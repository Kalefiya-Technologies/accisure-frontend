import { describe, expect, it } from "vitest";
import {
  appealRejectedClaim,
  createClaim,
  recordClaimDecision,
} from "./insurance-ops-core";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "./insurance-ops-test-seed";
import type { OpsActor } from "./insurance-ops-types";

describe("rejected claim appeal", () => {
  const staff: OpsActor = {
    accountId: "USR-2001",
    name: "Elena Rostova",
    permissions: ["claim:view", "claim:create", "claim:approve"],
  };
  const owner: OpsActor = {
    accountId: "USR-1001",
    name: "Maya Lin",
    permissions: ["claim:view"],
  };

  it("lets the linked customer appeal a rejected claim once", () => {
    const created = createClaim(createInsuranceOpsSeed(), staff, {
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Rear bumper damage claim after reviewed accident.",
      damageType: "Rear-End Collision",
    });
    expect(created.result.ok).toBe(true);
    const claim = created.state.claims[0];
    const rejected = recordClaimDecision(created.state, staff, claim.id, {
      action: "decision_rejected",
      note: "Photographs do not show the damaged area clearly.",
      reasonCode: "Insufficient evidence",
      expectedUpdatedAt: claim.updatedAt,
    });
    expect(rejected.result.ok).toBe(true);
    const appealed = appealRejectedClaim(
      rejected.state,
      owner,
      claim.id,
      "Additional close-up photographs of the rear bumper are attached."
    );
    expect(appealed.result.ok).toBe(true);
    expect(appealed.state.claims[0].status).toBe("Under Review");
    expect(appealed.state.claims[0].appealCount).toBe(1);
    const second = appealRejectedClaim(
      appealed.state,
      owner,
      claim.id,
      "Trying to appeal a second time should fail."
    );
    expect(second.result.ok).toBe(false);
  });
});
