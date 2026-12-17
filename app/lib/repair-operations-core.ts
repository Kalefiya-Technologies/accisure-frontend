import { createId } from "@/app/lib/insurance-ops-core";
import type {
  Garage,
  GarageQuote,
  RepairJob,
  RepairStatus,
  StaffWorkflowState,
  WorkflowResult,
} from "@/app/lib/staff-workflow-core";

export const REPAIR_QUEUE_SECTIONS = [
  {
    id: "requests",
    label: "Repair Requests",
    purpose: "View approved vehicle repair requests",
  },
  {
    id: "tenders",
    label: "Open Tenders",
    purpose: "View repair opportunities published to garages",
  },
  {
    id: "quotes",
    label: "Submitted Quotes",
    purpose: "View quotations received from garages",
  },
  {
    id: "evaluation",
    label: "Quote Evaluation",
    purpose: "Compare and evaluate quotations",
  },
  {
    id: "awarded",
    label: "Awarded Contracts",
    purpose: "View selected garages and approved tenders",
  },
  {
    id: "active",
    label: "Active Repairs",
    purpose: "Monitor ongoing repair work",
  },
  {
    id: "completed",
    label: "Completed Repairs",
    purpose: "Review completed jobs and reports",
  },
] as const;

export type RepairQueueSectionId =
  (typeof REPAIR_QUEUE_SECTIONS)[number]["id"];

const SECTION_STATUS: Record<
  Exclude<RepairQueueSectionId, "quotes">,
  RepairStatus
> = {
  requests: "Requested",
  tenders: "Tender Open",
  evaluation: "Under Evaluation",
  awarded: "Awarded",
  active: "In Progress",
  completed: "Completed",
};

function nowIso() {
  return new Date().toISOString();
}

function requireText(value: string, label: string) {
  if (!value.trim()) return `${label} is required.`;
  return undefined;
}

function fail(state: StaffWorkflowState, error: string): WorkflowResult {
  return { ok: false, error, state };
}

function findRepair(state: StaffWorkflowState, repairId: string) {
  return state.repairs.find((entry) => entry.id === repairId);
}

function patchRepair(
  state: StaffWorkflowState,
  repairId: string,
  updates: Partial<RepairJob>
): StaffWorkflowState {
  const updatedAt = nowIso();
  return {
    ...state,
    repairs: state.repairs.map((entry) =>
      entry.id === repairId ? { ...entry, ...updates, updatedAt } : entry
    ),
  };
}

export function approvedGarages(state: StaffWorkflowState): Garage[] {
  return state.garages.filter((garage) => garage.status === "Approved");
}

const REPAIR_TENDER_EXCLUDED_ROLES = new Set([
  "Garage Manager",
  "Platform Administrator",
  "System Administrator",
  "Insurer Applicant",
  "Vehicle Owner",
]);

export function canManageRepairTenders(roles: readonly string[]) {
  return roles.some((role) => !REPAIR_TENDER_EXCLUDED_ROLES.has(role));
}

export function repairsInSection(
  state: StaffWorkflowState,
  section: Exclude<RepairQueueSectionId, "quotes">
) {
  const status = SECTION_STATUS[section];
  return state.repairs
    .filter((repair) => repair.status === status)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function submittedGarageQuotes(state: StaffWorkflowState) {
  return [...state.garageQuotes].sort((a, b) =>
    b.submittedAt.localeCompare(a.submittedAt)
  );
}

export function quotesForRepair(state: StaffWorkflowState, repairId: string) {
  return state.garageQuotes.filter((quote) => quote.repairId === repairId);
}

export function parseRepairAmount(value: string) {
  const match = value.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : Number.POSITIVE_INFINITY;
}

export function compareGarageQuotes(quotes: GarageQuote[]) {
  return [...quotes].sort(
    (a, b) =>
      parseRepairAmount(a.repairCost) - parseRepairAmount(b.repairCost) ||
      a.submittedAt.localeCompare(b.submittedAt)
  );
}

export function quoteDecision(
  repair: RepairJob | undefined,
  quote: GarageQuote
): "Submitted" | "Selected" | "Not selected" {
  if (!repair?.awardedQuoteId) return "Submitted";
  return repair.awardedQuoteId === quote.id ? "Selected" : "Not selected";
}

export function repairSectionCount(
  state: StaffWorkflowState,
  section: RepairQueueSectionId
) {
  if (section === "quotes") return state.garageQuotes.length;
  return repairsInSection(state, section).length;
}

export function createRepairRequest(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    RepairJob,
    "claimId" | "assessmentId" | "vehicle" | "owner" | "damageSummary"
  > & { insurerId?: string }
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") ||
    requireText(input.assessmentId, "Approved assessment") ||
    requireText(input.vehicle, "Vehicle") ||
    requireText(input.owner, "Owner") ||
    requireText(input.damageSummary, "Damage summary");
  if (missing) return fail(state, missing);
  const timestamp = nowIso();
  const job: RepairJob = {
    id: createId("repair"),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    claimId: input.claimId.trim(),
    assessmentId: input.assessmentId.trim(),
    vehicle: input.vehicle.trim(),
    owner: input.owner.trim(),
    damageSummary: input.damageSummary.trim(),
    garageId: "",
    awardedQuoteId: "",
    awardedBy: "",
    awardedAt: "",
    estimateAmount: "",
    tenderPublishedAt: "",
    tenderPublishedBy: "",
    status: "Requested",
    progressNotes: "",
    completionReport: "",
    finalInvoice: "",
    supportingEvidence: "",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: job.id,
    state: { ...state, repairs: [job, ...state.repairs] },
  };
}

export function publishRepairTender(
  state: StaffWorkflowState,
  repairId: string,
  actorId: string
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair request not found.");
  if (repair.status !== "Requested") {
    return fail(state, "Only a repair request can be published as a tender.");
  }
  if (approvedGarages(state).length === 0) {
    return fail(
      state,
      "Approve at least one certified garage before publishing the tender."
    );
  }
  const timestamp = nowIso();
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, {
      status: "Tender Open",
      tenderPublishedAt: timestamp,
      tenderPublishedBy: actorId,
    }),
  };
}

export function submitGarageQuote(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    GarageQuote,
    | "repairId"
    | "garageId"
    | "repairCost"
    | "spareParts"
    | "laborCost"
    | "estimatedCompletionTime"
    | "repairApproach"
  >
): WorkflowResult {
  const repair = findRepair(state, input.repairId);
  if (!repair) return fail(state, "Repair tender not found.");
  if (repair.status !== "Tender Open") {
    return fail(
      state,
      "Quotations are accepted only while the repair tender is open."
    );
  }
  const garage = state.garages.find((entry) => entry.id === input.garageId);
  if (!garage || garage.status !== "Approved") {
    return fail(state, "Only an approved certified garage can submit a quotation.");
  }
  const missing =
    requireText(input.repairCost, "Repair cost") ||
    requireText(input.spareParts, "Required spare parts") ||
    requireText(input.laborCost, "Labor cost") ||
    requireText(input.estimatedCompletionTime, "Estimated completion time") ||
    requireText(input.repairApproach, "Repair approach");
  if (missing) return fail(state, missing);
  const timestamp = nowIso();
  const existing = state.garageQuotes.find(
    (quote) => quote.repairId === input.repairId && quote.garageId === input.garageId
  );
  const quote: GarageQuote = {
    id: existing?.id ?? createId("quote"),
    repairId: input.repairId,
    garageId: input.garageId,
    repairCost: input.repairCost.trim(),
    spareParts: input.spareParts.trim(),
    laborCost: input.laborCost.trim(),
    estimatedCompletionTime: input.estimatedCompletionTime.trim(),
    repairApproach: input.repairApproach.trim(),
    submittedAt: timestamp,
    submittedBy: actorId,
  };
  const garageQuotes = existing
    ? state.garageQuotes.map((entry) => (entry.id === existing.id ? quote : entry))
    : [quote, ...state.garageQuotes];
  return {
    ok: true,
    id: quote.id,
    state: { ...state, garageQuotes },
  };
}

export function beginQuoteEvaluation(
  state: StaffWorkflowState,
  repairId: string
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair tender not found.");
  if (repair.status !== "Tender Open") {
    return fail(state, "Only an open tender can move into quote evaluation.");
  }
  if (quotesForRepair(state, repairId).length === 0) {
    return fail(
      state,
      "At least one garage quotation is required before evaluation."
    );
  }
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, { status: "Under Evaluation" }),
  };
}

export function awardGarageQuote(
  state: StaffWorkflowState,
  repairId: string,
  quoteId: string,
  actorId: string
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair tender not found.");
  if (repair.status !== "Under Evaluation") {
    return fail(
      state,
      "Select a garage only while quotations are under evaluation."
    );
  }
  const quote = state.garageQuotes.find(
    (entry) => entry.id === quoteId && entry.repairId === repairId
  );
  if (!quote) {
    return fail(state, "Select a quotation submitted for this tender.");
  }
  const garage = state.garages.find((entry) => entry.id === quote.garageId);
  if (!garage || garage.status !== "Approved") {
    return fail(state, "The selected garage is no longer approved.");
  }
  const timestamp = nowIso();
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, {
      status: "Awarded",
      garageId: quote.garageId,
      awardedQuoteId: quote.id,
      awardedBy: actorId,
      awardedAt: timestamp,
      estimateAmount: quote.repairCost,
    }),
  };
}

export function startRepairWork(
  state: StaffWorkflowState,
  repairId: string
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair assignment not found.");
  if (repair.status !== "Awarded" || !repair.garageId) {
    return fail(
      state,
      "The garage can start work only after the insurer approves the selection."
    );
  }
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, {
      status: "In Progress",
      progressNotes:
        repair.progressNotes || "Work started after authorization.",
    }),
  };
}

export function recordRepairProgress(
  state: StaffWorkflowState,
  repairId: string,
  notes: string
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair job not found.");
  if (repair.status !== "In Progress") {
    return fail(state, "Progress is recorded after the garage starts the repair.");
  }
  const missing = requireText(notes, "Progress update");
  if (missing) return fail(state, missing);
  const stamp = nowIso().slice(0, 16).replace("T", " ");
  const line = `${stamp} — ${notes.trim()}`;
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, {
      progressNotes: repair.progressNotes ? `${repair.progressNotes}\n${line}` : line,
    }),
  };
}

export function completeRepair(
  state: StaffWorkflowState,
  repairId: string,
  input: Pick<RepairJob, "completionReport" | "finalInvoice" | "supportingEvidence">
): WorkflowResult {
  const repair = findRepair(state, repairId);
  if (!repair) return fail(state, "Repair job not found.");
  if (repair.status !== "In Progress") {
    return fail(
      state,
      "Submit completion after the garage has started the authorized repair."
    );
  }
  const missing =
    requireText(input.completionReport, "Completion report") ||
    requireText(input.finalInvoice, "Final invoice") ||
    requireText(input.supportingEvidence, "Supporting evidence");
  if (missing) return fail(state, missing);
  return {
    ok: true,
    id: repairId,
    state: patchRepair(state, repairId, {
      status: "Completed",
      completionReport: input.completionReport.trim(),
      finalInvoice: input.finalInvoice.trim(),
      supportingEvidence: input.supportingEvidence.trim(),
    }),
  };
}
