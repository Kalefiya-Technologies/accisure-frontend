import {
  garageForManager,
  type Garage,
  type GarageQuote,
  type RepairJob,
  type StaffWorkflowState,
} from "@/app/lib/staff-workflow-core";
import {
  quoteDecision,
  repairsInSection,
  submittedGarageQuotes,
} from "@/app/lib/repair-operations-core";

export function linkedGarage(
  state: StaffWorkflowState,
  accountId: string | undefined
): Garage | undefined {
  if (!accountId) return undefined;
  return garageForManager(state, accountId);
}

export function openRepairOpportunities(state: StaffWorkflowState): RepairJob[] {
  return repairsInSection(state, "tenders");
}

export function garageSubmittedQuotes(
  state: StaffWorkflowState,
  garageId: string
): GarageQuote[] {
  return submittedGarageQuotes(state).filter((quote) => quote.garageId === garageId);
}

export function garageRepairsByStatus(
  state: StaffWorkflowState,
  garageId: string,
  status: "Awarded" | "In Progress" | "Completed"
): RepairJob[] {
  const section =
    status === "Awarded"
      ? "awarded"
      : status === "In Progress"
        ? "active"
        : "completed";
  return repairsInSection(state, section).filter(
    (repair) => repair.garageId === garageId
  );
}

export function garageQuoteLabel(
  state: StaffWorkflowState,
  quote: GarageQuote
): "Submitted" | "Selected" | "Not selected" {
  const repair = state.repairs.find((entry) => entry.id === quote.repairId);
  return quoteDecision(repair, quote);
}

export function garageSubmittedQuotesForIds(
  state: StaffWorkflowState,
  garageIds: readonly string[]
): GarageQuote[] {
  const allowed = new Set(garageIds);
  return submittedGarageQuotes(state).filter((quote) => allowed.has(quote.garageId));
}

export function garageRepairsByStatusForIds(
  state: StaffWorkflowState,
  garageIds: readonly string[],
  status: "Awarded" | "In Progress" | "Completed"
): RepairJob[] {
  const allowed = new Set(garageIds);
  const section =
    status === "Awarded"
      ? "awarded"
      : status === "In Progress"
        ? "active"
        : "completed";
  return repairsInSection(state, section).filter((repair) =>
    allowed.has(repair.garageId)
  );
}

export function garageDashboardCountsForIds(
  state: StaffWorkflowState,
  garageIds: readonly string[]
) {
  return {
    opportunities: openRepairOpportunities(state).length,
    quotations: garageIds.length ? garageSubmittedQuotesForIds(state, garageIds).length : 0,
    awarded: garageIds.length
      ? garageRepairsByStatusForIds(state, garageIds, "Awarded").length
      : 0,
    active: garageIds.length
      ? garageRepairsByStatusForIds(state, garageIds, "In Progress").length
      : 0,
    completed: garageIds.length
      ? garageRepairsByStatusForIds(state, garageIds, "Completed").length
      : 0,
  };
}

export function garageDashboardCounts(
  state: StaffWorkflowState,
  garageId: string | undefined
) {
  return garageDashboardCountsForIds(state, garageId ? [garageId] : []);
}
