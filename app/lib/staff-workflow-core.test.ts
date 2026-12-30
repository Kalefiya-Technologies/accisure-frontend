import { describe, expect, it } from "vitest";
import {
  EMPTY_WORKFLOW,
  createGarage,
  createRecoveryCase,
  createSettlement,
  outstandingRecovery,
  recordRecoveryPayment,
  setSettlementStatus,
} from "./staff-workflow-core";

describe("staff workflow", () => {
  it("registers a garage as pending", () => {
    const result = createGarage(EMPTY_WORKFLOW, "USR-1", {
      name: "Bole Motors",
      city: "Addis Ababa",
      region: "Addis Ababa",
      phone: "+251911000000",
      serviceCategories: "Bodywork",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.garages[0].status).toBe("Pending");
  });

  it("blocks the maker from approving a settlement", () => {
    const created = createSettlement(EMPTY_WORKFLOW, "USR-1", {
      claimId: "claim-1",
      kind: "Cash in lieu",
      amount: "10000",
      breakdown: "Labour 4000, parts 6000",
      payee: "Customer",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const blocked = setSettlementStatus(
      created.state,
      created.id,
      "Approved",
      "USR-1"
    );
    expect(blocked.ok).toBe(false);
    const approved = setSettlementStatus(
      created.state,
      created.id,
      "Approved",
      "USR-2"
    );
    expect(approved.ok).toBe(true);
  });

  it("tracks outstanding recovery after a payment", () => {
    const opened = createRecoveryCase(EMPTY_WORKFLOW, "USR-1", {
      claimId: "claim-1",
      thirdParty: "Other insurer",
      amountToRecover: 5000,
    });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const paid = recordRecoveryPayment(opened.state, opened.id, 2000);
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    expect(outstandingRecovery(paid.state.recoveries[0])).toBe(3000);
    expect(paid.state.recoveries[0].status).toBe("Partial");
  });

  it("requires an AcciSure company or an external insurer name and email", () => {
    const missingCompany = createRecoveryCase(EMPTY_WORKFLOW, "USR-1", {
      claimId: "claim-1",
      thirdParty: "",
      amountToRecover: 1000,
      counterpartyKind: "ACCISURE",
    });
    expect(missingCompany.ok).toBe(false);

    const missingEmail = createRecoveryCase(EMPTY_WORKFLOW, "USR-1", {
      claimId: "claim-1",
      thirdParty: "Outside Insurer",
      amountToRecover: 1000,
      counterpartyKind: "EXTERNAL",
    });
    expect(missingEmail.ok).toBe(false);

    const external = createRecoveryCase(EMPTY_WORKFLOW, "USR-1", {
      claimId: "claim-1",
      thirdParty: "Outside Insurer",
      amountToRecover: 1000,
      counterpartyKind: "EXTERNAL",
      officialEmail: "claims@outside.example",
    });
    expect(external.ok).toBe(true);
  });
});
