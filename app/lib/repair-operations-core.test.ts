import { describe, expect, it } from "vitest";
import {
  EMPTY_WORKFLOW,
  createGarage,
  normalizeWorkflow,
  setGarageStatus,
} from "./staff-workflow-core";
import {
  awardGarageQuote,
  beginQuoteEvaluation,
  canManageRepairTenders,
  completeRepair,
  createRepairRequest,
  publishRepairTender,
  quoteDecision,
  recordRepairProgress,
  startRepairWork,
  submitGarageQuote,
} from "./repair-operations-core";

const requestInput = {
  claimId: "CLM-100",
  assessmentId: "ASM-100",
  vehicle: "2019 Toyota Vitz (AA-12345)",
  owner: "Maya Lin",
  damageSummary: "Front bumper and left headlamp. Moderate severity.",
};

function approvedGarage() {
  const created = createGarage(EMPTY_WORKFLOW, "USR-OFFICER", {
    name: "Bole Motors",
    city: "Addis Ababa",
    region: "Addis Ababa",
    phone: "+251911000000",
    serviceCategories: "Bodywork, paint",
  });
  if (!created.ok) throw new Error(created.error);
  const approved = setGarageStatus(created.state, created.id, "Approved");
  if (!approved.ok) throw new Error(approved.error);
  return approved;
}

describe("repair garage selection", () => {
  it("keeps garage selection behind tender, quotation, and approval", () => {
    const garage = approvedGarage();
    const requested = createRepairRequest(
      garage.state,
      "USR-OFFICER",
      requestInput
    );
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;
    expect(requested.state.repairs[0].status).toBe("Requested");
    expect(requested.state.repairs[0].garageId).toBe("");

    const quotedTooSoon = submitGarageQuote(requested.state, "USR-GARAGE", {
      repairId: requested.id,
      garageId: garage.id,
      repairCost: "80000",
      spareParts: "Bumper, lamp",
      laborCost: "15000",
      estimatedCompletionTime: "5 days",
      repairApproach: "Replace bumper and align lamp",
    });
    expect(quotedTooSoon.ok).toBe(false);

    const published = publishRepairTender(
      requested.state,
      requested.id,
      "USR-OFFICER"
    );
    expect(published.ok).toBe(true);
    if (!published.ok) return;

    const quoted = submitGarageQuote(published.state, "USR-GARAGE", {
      repairId: requested.id,
      garageId: garage.id,
      repairCost: "80000",
      spareParts: "Bumper, lamp",
      laborCost: "15000",
      estimatedCompletionTime: "5 days",
      repairApproach: "Replace bumper and align lamp",
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;
    const revised = submitGarageQuote(quoted.state, "USR-GARAGE", {
      repairId: requested.id,
      garageId: garage.id,
      repairCost: "76000",
      spareParts: "Bumper, lamp",
      laborCost: "14000",
      estimatedCompletionTime: "4 days",
      repairApproach: "Replace bumper and align lamp",
    });
    expect(revised.ok).toBe(true);
    if (!revised.ok) return;
    expect(revised.state.garageQuotes).toHaveLength(1);
    expect(revised.state.garageQuotes[0].repairCost).toBe("76000");

    const awardedTooSoon = awardGarageQuote(
      revised.state,
      requested.id,
      revised.state.garageQuotes[0].id,
      "USR-OFFICER"
    );
    expect(awardedTooSoon.ok).toBe(false);

    const evaluation = beginQuoteEvaluation(revised.state, requested.id);
    expect(evaluation.ok).toBe(true);
    if (!evaluation.ok) return;
    const lateQuote = submitGarageQuote(evaluation.state, "USR-GARAGE", {
      repairId: requested.id,
      garageId: garage.id,
      repairCost: "70000",
      spareParts: "Bumper",
      laborCost: "10000",
      estimatedCompletionTime: "4 days",
      repairApproach: "Repair in place",
    });
    expect(lateQuote.ok).toBe(false);

    const awarded = awardGarageQuote(
      evaluation.state,
      requested.id,
      evaluation.state.garageQuotes[0].id,
      "USR-OFFICER"
    );
    expect(awarded.ok).toBe(true);
    if (!awarded.ok) return;
    expect(awarded.state.repairs[0]).toMatchObject({
      status: "Awarded",
      garageId: garage.id,
      estimateAmount: "76000",
      awardedBy: "USR-OFFICER",
    });
    expect(
      quoteDecision(awarded.state.repairs[0], awarded.state.garageQuotes[0])
    ).toBe("Selected");

    const completedTooSoon = completeRepair(awarded.state, requested.id, {
      completionReport: "Done",
      finalInvoice: "INV-1",
      supportingEvidence: "Photos",
    });
    expect(completedTooSoon.ok).toBe(false);

    const started = startRepairWork(awarded.state, requested.id);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const progressed = recordRepairProgress(
      started.state,
      requested.id,
      "Parts fitted. Paint pending."
    );
    expect(progressed.ok).toBe(true);
    if (!progressed.ok) return;
    const completed = completeRepair(progressed.state, requested.id, {
      completionReport: "Vehicle returned to pre-accident condition.",
      finalInvoice: "76000 ETB",
      supportingEvidence: "Final photos and alignment sheet",
    });
    expect(completed.ok).toBe(true);
    if (!completed.ok) return;
    expect(completed.state.repairs[0].status).toBe("Completed");
  });

  it("refuses a tender when no certified garage is approved", () => {
    const requested = createRepairRequest(EMPTY_WORKFLOW, "USR-OFFICER", requestInput);
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;
    const published = publishRepairTender(
      requested.state,
      requested.id,
      "USR-OFFICER"
    );
    expect(published.ok).toBe(false);
  });

  it("refuses quotations from garages that are not approved", () => {
    const created = createGarage(EMPTY_WORKFLOW, "USR-OFFICER", {
      name: "Pending Shop",
      city: "Adama",
      region: "Oromia",
      phone: "+251911000001",
      serviceCategories: "Mechanical",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const requested = createRepairRequest(created.state, "USR-OFFICER", requestInput);
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;
    const withApproved = createGarage(requested.state, "USR-OFFICER", {
      name: "Certified Shop",
      city: "Adama",
      region: "Oromia",
      phone: "+251911000002",
      serviceCategories: "Bodywork",
    });
    expect(withApproved.ok).toBe(true);
    if (!withApproved.ok) return;
    const approved = setGarageStatus(withApproved.state, withApproved.id, "Approved");
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;
    const published = publishRepairTender(approved.state, requested.id, "USR-OFFICER");
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    const quoted = submitGarageQuote(published.state, "USR-GARAGE", {
      repairId: requested.id,
      garageId: created.id,
      repairCost: "1000",
      spareParts: "Panel",
      laborCost: "500",
      estimatedCompletionTime: "2 days",
      repairApproach: "Panel repair",
    });
    expect(quoted.ok).toBe(false);
  });

  it("lets an insurance officer run tenders and keeps a garage-only role on quotations", () => {
    expect(canManageRepairTenders(["Insurance Officer"])).toBe(true);
    expect(canManageRepairTenders(["Platform Administrator"])).toBe(false);
    expect(canManageRepairTenders(["System Administrator"])).toBe(false);
    expect(canManageRepairTenders(["Garage Manager"])).toBe(false);
    expect(canManageRepairTenders(["Garage Manager", "Insurance Officer"])).toBe(true);
  });

  it("maps a legacy assigned job onto the awarded stage", () => {
    const state = normalizeWorkflow({
      repairs: [
        {
          id: "repair-1",
          claimId: "CLM-1",
          garageId: "garage-1",
          vehicle: "Vitz",
          owner: "Maya",
          estimateAmount: "1000",
          status: "Assigned",
          progressNotes: "",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          createdBy: "USR-1",
        },
      ],
    });
    expect(state.repairs[0].status).toBe("Awarded");
    expect(state.repairs[0].damageSummary).toBe("");
    expect(state.garageQuotes).toEqual([]);
  });
});
