import { describe, expect, it } from "vitest";
import { createClaim } from "@/app/lib/insurance-ops-core";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import type { OpsActor } from "@/app/lib/insurance-ops-types";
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
