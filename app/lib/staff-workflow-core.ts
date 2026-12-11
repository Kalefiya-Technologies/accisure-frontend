import { createId } from "@/app/lib/insurance-ops-core";
import {
  PLATFORM_DENY_SCOPE,
  accidentVisibleToInsurer,
  claimInsurerId,
} from "@/app/lib/insurer-scope";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

export type GarageStatus = "Pending" | "Approved" | "Deactivated";
export type RepairStatus =
  | "Requested"
  | "Tender Open"
  | "Under Evaluation"
  | "Awarded"
  | "In Progress"
  | "Completed";
export type SettlementKind = "Repair-based" | "Cash in lieu";
export type SettlementStatus =
  | "Draft"
  | "Submitted"
  | "Approved"
  | "Returned"
  | "Paid"
  | "Reversed";
export type RecoveryStatus =
  | "Open"
  | "Notice sent"
  | "Partial"
  | "Collected"
  | "Written off"
  | "Closed";
export type FraudOutcome =
  | "Open"
  | "Cleared"
  | "Confirmed risk"
  | "Escalated";
export type InvestigationStatus =
  | "Flagged"
  | "Assigned"
  | "Under Investigation"
  | "Awaiting Evidence"
  | "Report Submitted"
  | "Closed";
export type AiAssessorDecision = "Pending" | "Accepted" | "Edited" | "Rejected";
export type EvidenceDecision =
  | "Accepted"
  | "Rejected"
  | "Clarification requested";

export interface Garage {
  id: string;
  name: string;
  city: string;
  region: string;
  phone: string;
  serviceCategories: string;
  status: GarageStatus;
  /** Linked Garage Manager account when claimed from the garage portal. */
  managerAccountId?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface RepairJob {
  id: string;
  insurerId?: string;
  claimId: string;
  assessmentId: string;
  vehicle: string;
  owner: string;
  damageSummary: string;
  garageId: string;
  awardedQuoteId: string;
  awardedBy: string;
  awardedAt: string;
  estimateAmount: string;
  tenderPublishedAt: string;
  tenderPublishedBy: string;
  status: RepairStatus;
  progressNotes: string;
  completionReport: string;
  finalInvoice: string;
  supportingEvidence: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface GarageQuote {
  id: string;
  repairId: string;
  garageId: string;
  repairCost: string;
  spareParts: string;
  laborCost: string;
  estimatedCompletionTime: string;
  repairApproach: string;
  submittedAt: string;
  submittedBy: string;
}

export interface Settlement {
  id: string;
  insurerId?: string;
  claimId: string;
  kind: SettlementKind;
  amount: string;
  breakdown: string;
  preparedBy: string;
  approvedBy?: string;
  payee: string;
  status: SettlementStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RecoveryCase {
  id: string;
  insurerId?: string;
  claimId: string;
  thirdParty: string;
  amountToRecover: number;
  amountReceived: number;
  correspondence: string;
  status: RecoveryStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface PremiumRule {
  id: string;
  insurerId?: string;
  name: string;
  productType: string;
  version: string;
  effectiveDate: string;
  baseRate: string;
  deductible: string;
  status: "Draft" | "Active" | "Superseded";
  createdAt: string;
  createdBy: string;
}

export interface FraudCase {
  id: string;
  insurerId?: string;
  claimId: string;
  reasons: string;
  notes: string;
  /** AI risk signals that support investigation; never an automatic fraud declaration. */
  riskIndicators: string;
  findings: string;
  investigationStatus: InvestigationStatus;
  assignedInvestigatorId: string;
  assignedBy: string;
  assignedAt: string;
  reportSubmittedAt: string;
  outcome: FraudOutcome;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface AiAssessment {
  id: string;
  insurerId?: string;
  claimId: string;
  accidentId: string;
  suggestedParts: string;
  damageTypes: string;
  severity: string;
  confidence: string;
  explanation: string;
  assessorDecision: AiAssessorDecision;
  assessorNotes: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface EvidenceReview {
  id: string;
  insurerId?: string;
  accidentId: string;
  attachmentId: string;
  decision: EvidenceDecision;
  note: string;
  reusedPhoto: boolean;
  createdAt: string;
  actorId: string;
}

export interface StaffWorkflowState {
  version: 1;
  garages: Garage[];
  repairs: RepairJob[];
  garageQuotes: GarageQuote[];
  settlements: Settlement[];
  recoveries: RecoveryCase[];
  premiumRules: PremiumRule[];
  fraudCases: FraudCase[];
  aiAssessments: AiAssessment[];
  evidenceReviews: EvidenceReview[];
}

export const EMPTY_WORKFLOW: StaffWorkflowState = {
  version: 1,
  garages: [],
  repairs: [],
  garageQuotes: [],
  settlements: [],
  recoveries: [],
  premiumRules: [],
  fraudCases: [],
  aiAssessments: [],
  evidenceReviews: [],
};

export type WorkflowResult =
  | { ok: true; state: StaffWorkflowState; id: string }
  | { ok: false; error: string; state: StaffWorkflowState };

function nowIso() {
  return new Date().toISOString();
}

function requireText(value: string, label: string): string | undefined {
  if (!value.trim()) return `${label} is required.`;
  return undefined;
}

export function createGarage(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    Garage,
    "name" | "city" | "region" | "phone" | "serviceCategories"
  > & { managerAccountId?: string; status?: GarageStatus }
): WorkflowResult {
  const missing =
    requireText(input.name, "Garage name") ||
    requireText(input.city, "City") ||
    requireText(input.phone, "Phone");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const garage: Garage = {
    name: input.name.trim(),
    city: input.city.trim(),
    region: input.region.trim(),
    phone: input.phone.trim(),
    serviceCategories: input.serviceCategories.trim(),
    id: createId("garage"),
    status: input.status ?? "Pending",
    ...(input.managerAccountId
      ? { managerAccountId: input.managerAccountId }
      : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: garage.id,
    state: { ...state, garages: [...state.garages, garage] },
  };
}

export function updateGarageProfile(
  state: StaffWorkflowState,
  garageId: string,
  input: Partial<
    Pick<
      Garage,
      | "name"
      | "city"
      | "region"
      | "phone"
      | "serviceCategories"
      | "managerAccountId"
      | "status"
    >
  >
): WorkflowResult {
  const existing = state.garages.find((entry) => entry.id === garageId);
  if (!existing) return { ok: false, error: "Garage not found.", state };
  return {
    ok: true,
    id: garageId,
    state: {
      ...state,
      garages: state.garages.map((entry) =>
        entry.id === garageId
          ? {
              ...entry,
              ...input,
              name: input.name?.trim() ?? entry.name,
              city: input.city?.trim() ?? entry.city,
              region: input.region?.trim() ?? entry.region,
              phone: input.phone?.trim() ?? entry.phone,
              serviceCategories:
                input.serviceCategories?.trim() ?? entry.serviceCategories,
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
  };
}

export function garageForManager(
  state: StaffWorkflowState,
  accountId: string
): Garage | undefined {
  return state.garages.find((garage) => garage.managerAccountId === accountId);
}

export function setGarageStatus(
  state: StaffWorkflowState,
  garageId: string,
  status: GarageStatus
): WorkflowResult {
  const existing = state.garages.find((entry) => entry.id === garageId);
  if (!existing) return { ok: false, error: "Garage not found.", state };
  return {
    ok: true,
    id: garageId,
    state: {
      ...state,
      garages: state.garages.map((entry) =>
        entry.id === garageId
          ? { ...entry, status, updatedAt: nowIso() }
          : entry
      ),
    },
  };
}

export function createSettlement(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<Settlement, "claimId" | "kind" | "amount" | "breakdown" | "payee"> & {
    insurerId?: string;
  }
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") || requireText(input.amount, "Amount");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const settlement: Settlement = {
    ...input,
    id: createId("settlement"),
    preparedBy: actorId,
    status: "Draft",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  return {
    ok: true,
    id: settlement.id,
    state: { ...state, settlements: [...state.settlements, settlement] },
  };
}

export function setSettlementStatus(
  state: StaffWorkflowState,
  settlementId: string,
  status: SettlementStatus,
  actorId: string
): WorkflowResult {
  const existing = state.settlements.find((entry) => entry.id === settlementId);
  if (!existing) return { ok: false, error: "Settlement not found.", state };
  if (status === "Approved" && existing.preparedBy === actorId) {
    return {
      ok: false,
      error: "A different authorized user must approve this settlement.",
      state,
    };
  }
  return {
    ok: true,
    id: settlementId,
    state: {
      ...state,
      settlements: state.settlements.map((entry) =>
        entry.id === settlementId
          ? {
              ...entry,
              status,
              approvedBy: status === "Approved" ? actorId : entry.approvedBy,
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
  };
}

export function createRecoveryCase(
  state: StaffWorkflowState,
  actorId: string,
  input: {
    claimId: string;
    thirdParty: string;
    amountToRecover: number;
    correspondence?: string;
    insurerId?: string;
  }
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") ||
    requireText(input.thirdParty, "Responsible party");
  if (missing) return { ok: false, error: missing, state };
  if (!Number.isFinite(input.amountToRecover) || input.amountToRecover <= 0) {
    return { ok: false, error: "Recovery amount must be greater than zero.", state };
  }
  const timestamp = nowIso();
  const record: RecoveryCase = {
    id: createId("recovery"),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    claimId: input.claimId.trim(),
    thirdParty: input.thirdParty.trim(),
    amountToRecover: input.amountToRecover,
    amountReceived: 0,
    correspondence: input.correspondence?.trim() ?? "",
    status: "Open",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: record.id,
    state: { ...state, recoveries: [...state.recoveries, record] },
  };
}

export function recordRecoveryPayment(
  state: StaffWorkflowState,
  recoveryId: string,
  amount: number
): WorkflowResult {
  const existing = state.recoveries.find((entry) => entry.id === recoveryId);
  if (!existing) return { ok: false, error: "Recovery case not found.", state };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Payment amount must be greater than zero.", state };
  }
  const amountReceived = existing.amountReceived + amount;
  const outstanding = existing.amountToRecover - amountReceived;
  const status: RecoveryStatus =
    outstanding <= 0 ? "Collected" : "Partial";
  return {
    ok: true,
    id: recoveryId,
    state: {
      ...state,
      recoveries: state.recoveries.map((entry) =>
        entry.id === recoveryId
          ? { ...entry, amountReceived, status, updatedAt: nowIso() }
          : entry
      ),
    },
  };
}

export function setRecoveryStatus(
  state: StaffWorkflowState,
  recoveryId: string,
  status: RecoveryStatus
): WorkflowResult {
  const existing = state.recoveries.find((entry) => entry.id === recoveryId);
  if (!existing) return { ok: false, error: "Recovery case not found.", state };
  return {
    ok: true,
    id: recoveryId,
    state: {
      ...state,
      recoveries: state.recoveries.map((entry) =>
        entry.id === recoveryId
          ? { ...entry, status, updatedAt: nowIso() }
          : entry
      ),
    },
  };
}

export function outstandingRecovery(record: RecoveryCase): number {
  return Math.max(0, record.amountToRecover - record.amountReceived);
}

export function createPremiumRule(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    PremiumRule,
    "name" | "productType" | "version" | "effectiveDate" | "baseRate" | "deductible"
  > & { insurerId?: string }
): WorkflowResult {
  const missing =
    requireText(input.name, "Rule name") ||
    requireText(input.version, "Version") ||
    requireText(input.baseRate, "Base rate");
  if (missing) return { ok: false, error: missing, state };
  const rule: PremiumRule = {
    ...input,
    id: createId("premium-rule"),
    status: "Draft",
    createdAt: nowIso(),
    createdBy: actorId,
  };
  return {
    ok: true,
    id: rule.id,
    state: { ...state, premiumRules: [...state.premiumRules, rule] },
  };
}

export function createFraudCase(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<FraudCase, "claimId" | "reasons" | "notes" | "riskIndicators"> & {
    insurerId?: string;
    assignedInvestigatorId?: string;
  }
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") || requireText(input.reasons, "Flag reasons");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const assignedInvestigatorId = input.assignedInvestigatorId?.trim() ?? "";
  const record: FraudCase = {
    claimId: input.claimId.trim(),
    reasons: input.reasons.trim(),
    notes: (input.notes ?? "").trim(),
    riskIndicators: (input.riskIndicators ?? "").trim(),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    id: createId("fraud"),
    findings: "",
    investigationStatus: assignedInvestigatorId ? "Assigned" : "Flagged",
    assignedInvestigatorId,
    assignedBy: assignedInvestigatorId ? actorId : "",
    assignedAt: assignedInvestigatorId ? timestamp : "",
    reportSubmittedAt: "",
    outcome: "Open",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: record.id,
    state: { ...state, fraudCases: [...state.fraudCases, record] },
  };
}

function patchFraudCase(
  state: StaffWorkflowState,
  caseId: string,
  patch: Partial<FraudCase>
): StaffWorkflowState {
  return {
    ...state,
    fraudCases: state.fraudCases.map((entry) =>
      entry.id === caseId ? { ...entry, ...patch, updatedAt: nowIso() } : entry
    ),
  };
}

export function assignFraudInvestigation(
  state: StaffWorkflowState,
  caseId: string,
  actorId: string,
  investigatorAccountId: string
): WorkflowResult {
  const existing = state.fraudCases.find((entry) => entry.id === caseId);
  if (!existing) return { ok: false, error: "Investigation case not found.", state };
  const missing = requireText(investigatorAccountId, "Claims Fraud Investigator");
  if (missing) return { ok: false, error: missing, state };
  if (investigatorAccountId === actorId) {
    return {
      ok: false,
      error:
        "Claims Officers assign investigations. Investigators do not assign cases to themselves.",
      state,
    };
  }
  const timestamp = nowIso();
  return {
    ok: true,
    id: caseId,
    state: patchFraudCase(state, caseId, {
      assignedInvestigatorId: investigatorAccountId.trim(),
      assignedBy: actorId,
      assignedAt: timestamp,
      investigationStatus:
        existing.investigationStatus === "Flagged" || !existing.investigationStatus
          ? "Assigned"
          : existing.investigationStatus,
    }),
  };
}

export function setFraudInvestigationStatus(
  state: StaffWorkflowState,
  caseId: string,
  status: InvestigationStatus,
  notes?: string
): WorkflowResult {
  const existing = state.fraudCases.find((entry) => entry.id === caseId);
  if (!existing) return { ok: false, error: "Investigation case not found.", state };
  return {
    ok: true,
    id: caseId,
    state: patchFraudCase(state, caseId, {
      investigationStatus: status,
      notes: notes?.trim() ? notes.trim() : existing.notes,
      ...(status === "Report Submitted"
        ? { reportSubmittedAt: existing.reportSubmittedAt || nowIso() }
        : {}),
      ...(status === "Closed" && existing.outcome === "Open"
        ? { outcome: "Cleared" }
        : {}),
    }),
  };
}

export function submitFraudInvestigationReport(
  state: StaffWorkflowState,
  caseId: string,
  input: { findings: string; notes?: string }
): WorkflowResult {
  const existing = state.fraudCases.find((entry) => entry.id === caseId);
  if (!existing) return { ok: false, error: "Investigation case not found.", state };
  const missing = requireText(input.findings, "Investigation findings");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  return {
    ok: true,
    id: caseId,
    state: patchFraudCase(state, caseId, {
      findings: input.findings.trim(),
      notes: input.notes?.trim() ? input.notes.trim() : existing.notes,
      investigationStatus: "Report Submitted",
      reportSubmittedAt: timestamp,
    }),
  };
}

export function setFraudOutcome(
  state: StaffWorkflowState,
  caseId: string,
  outcome: FraudOutcome,
  notes?: string
): WorkflowResult {
  const existing = state.fraudCases.find((entry) => entry.id === caseId);
  if (!existing) return { ok: false, error: "Fraud case not found.", state };
  return {
    ok: true,
    id: caseId,
    state: patchFraudCase(state, caseId, {
      outcome,
      notes: notes?.trim() ? notes.trim() : existing.notes,
      investigationStatus:
        outcome === "Open" ? existing.investigationStatus || "Flagged" : "Closed",
    }),
  };
}

export function investigationStatusCounts(state: StaffWorkflowState) {
  const counts = {
    flagged: 0,
    assigned: 0,
    underInvestigation: 0,
    awaitingEvidence: 0,
    reportsSubmitted: 0,
    closed: 0,
  };
  for (const entry of state.fraudCases) {
    const status = entry.investigationStatus || "Flagged";
    if (status === "Flagged") counts.flagged += 1;
    else if (status === "Assigned") counts.assigned += 1;
    else if (status === "Under Investigation") counts.underInvestigation += 1;
    else if (status === "Awaiting Evidence") counts.awaitingEvidence += 1;
    else if (status === "Report Submitted") counts.reportsSubmitted += 1;
    else if (status === "Closed") counts.closed += 1;
  }
  return counts;
}

export function createAiAssessment(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    AiAssessment,
    | "claimId"
    | "accidentId"
    | "suggestedParts"
    | "damageTypes"
    | "severity"
    | "confidence"
    | "explanation"
  > & { insurerId?: string }
): WorkflowResult {
  const missing = requireText(input.claimId, "Claim");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const record: AiAssessment = {
    ...input,
    id: createId("ai-assessment"),
    assessorDecision: "Pending",
    assessorNotes: "",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: record.id,
    state: { ...state, aiAssessments: [...state.aiAssessments, record] },
  };
}

export function setAiAssessorDecision(
  state: StaffWorkflowState,
  assessmentId: string,
  decision: AiAssessorDecision,
  notes: string
): WorkflowResult {
  const existing = state.aiAssessments.find((entry) => entry.id === assessmentId);
  if (!existing) return { ok: false, error: "AI assessment not found.", state };
  return {
    ok: true,
    id: assessmentId,
    state: {
      ...state,
      aiAssessments: state.aiAssessments.map((entry) =>
        entry.id === assessmentId
          ? {
              ...entry,
              assessorDecision: decision,
              assessorNotes: notes.trim(),
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
  };
}

export function recordEvidenceReview(
  state: StaffWorkflowState,
  actorId: string,
  input: Omit<EvidenceReview, "id" | "createdAt" | "actorId">
): WorkflowResult {
  const review: EvidenceReview = {
    ...input,
    id: createId("evidence-review"),
    createdAt: nowIso(),
    actorId,
  };
  return {
    ok: true,
    id: review.id,
    state: {
      ...state,
      evidenceReviews: [...state.evidenceReviews, review],
    },
  };
}

function workflowText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function migrateRepairStatus(status: unknown, garageId: string): RepairStatus {
  switch (status) {
    case "Requested":
    case "Tender Open":
    case "Under Evaluation":
    case "Awarded":
    case "In Progress":
    case "Completed":
      return status;
    case "Assigned":
      return garageId ? "Awarded" : "Requested";
    case "Estimate Submitted":
    case "Changes Requested":
      return "Under Evaluation";
    case "Estimate Approved":
      return "Awarded";
    case "On Hold":
    case "Rework":
      return "In Progress";
    default:
      return "Requested";
  }
}

function normalizeRepair(raw: unknown): RepairJob | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<RepairJob> & { status?: unknown };
  const id = workflowText(value.id);
  const claimId = workflowText(value.claimId);
  if (!id || !claimId) return null;
  const garageId = workflowText(value.garageId);
  return {
    id,
    ...(typeof value.insurerId === "string" && value.insurerId
      ? { insurerId: value.insurerId }
      : {}),
    claimId,
    assessmentId: workflowText(value.assessmentId),
    vehicle: workflowText(value.vehicle),
    owner: workflowText(value.owner),
    damageSummary: workflowText(value.damageSummary),
    garageId,
    awardedQuoteId: workflowText(value.awardedQuoteId),
    awardedBy: workflowText(value.awardedBy),
    awardedAt: workflowText(value.awardedAt),
    estimateAmount: workflowText(value.estimateAmount),
    tenderPublishedAt: workflowText(value.tenderPublishedAt),
    tenderPublishedBy: workflowText(value.tenderPublishedBy),
    status: migrateRepairStatus(value.status, garageId),
    progressNotes: workflowText(value.progressNotes),
    completionReport: workflowText(value.completionReport),
    finalInvoice: workflowText(value.finalInvoice),
    supportingEvidence: workflowText(value.supportingEvidence),
    createdAt: workflowText(value.createdAt),
    updatedAt: workflowText(value.updatedAt),
    createdBy: workflowText(value.createdBy),
  };
}

function normalizeGarageQuote(raw: unknown): GarageQuote | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<GarageQuote>;
  const id = workflowText(value.id);
  const repairId = workflowText(value.repairId);
  const garageId = workflowText(value.garageId);
  if (!id || !repairId || !garageId) return null;
  return {
    id,
    repairId,
    garageId,
    repairCost: workflowText(value.repairCost),
    spareParts: workflowText(value.spareParts),
    laborCost: workflowText(value.laborCost),
    estimatedCompletionTime: workflowText(value.estimatedCompletionTime),
    repairApproach: workflowText(value.repairApproach),
    submittedAt: workflowText(value.submittedAt),
    submittedBy: workflowText(value.submittedBy),
  };
}

function normalizeFraudCase(raw: unknown): FraudCase | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<FraudCase>;
  const id = workflowText(value.id);
  const claimId = workflowText(value.claimId);
  if (!id || !claimId) return null;
  const outcome = (value.outcome as FraudOutcome | undefined) ?? "Open";
  const investigationStatus =
    (value.investigationStatus as InvestigationStatus | undefined) ||
    (outcome === "Open" ? "Flagged" : "Closed");
  return {
    id,
    ...(value.insurerId ? { insurerId: workflowText(value.insurerId) } : {}),
    claimId,
    reasons: workflowText(value.reasons),
    notes: workflowText(value.notes),
    riskIndicators: workflowText(value.riskIndicators),
    findings: workflowText(value.findings),
    investigationStatus,
    assignedInvestigatorId: workflowText(value.assignedInvestigatorId),
    assignedBy: workflowText(value.assignedBy),
    assignedAt: workflowText(value.assignedAt),
    reportSubmittedAt: workflowText(value.reportSubmittedAt),
    outcome,
    createdAt: workflowText(value.createdAt) || nowIso(),
    updatedAt: workflowText(value.updatedAt) || nowIso(),
    createdBy: workflowText(value.createdBy),
  };
}

export function normalizeWorkflow(raw: unknown): StaffWorkflowState {
  const value = raw as Partial<StaffWorkflowState> | null;
  return {
    version: 1,
    garages: Array.isArray(value?.garages) ? value.garages : [],
    repairs: Array.isArray(value?.repairs)
      ? value.repairs.flatMap((entry) => {
          const repair = normalizeRepair(entry);
          return repair ? [repair] : [];
        })
      : [],
    garageQuotes: Array.isArray(value?.garageQuotes)
      ? value.garageQuotes.flatMap((entry) => {
          const quote = normalizeGarageQuote(entry);
          return quote ? [quote] : [];
        })
      : [],
    settlements: Array.isArray(value?.settlements) ? value.settlements : [],
    recoveries: Array.isArray(value?.recoveries) ? value.recoveries : [],
    premiumRules: Array.isArray(value?.premiumRules) ? value.premiumRules : [],
    fraudCases: Array.isArray(value?.fraudCases)
      ? value.fraudCases.flatMap((entry) => {
          const fraud = normalizeFraudCase(entry);
          return fraud ? [fraud] : [];
        })
      : [],
    aiAssessments: Array.isArray(value?.aiAssessments) ? value.aiAssessments : [],
    evidenceReviews: Array.isArray(value?.evidenceReviews)
      ? value.evidenceReviews
      : [],
  };
}

function workflowClaimInsurerId(
  ops: InsuranceOpsState,
  claimRefOrId: string
): string | undefined {
  const claim = ops.claims.find(
    (entry) =>
      entry.id === claimRefOrId || entry.referenceNumber === claimRefOrId
  );
  return claim ? claimInsurerId(ops, claim.id) : undefined;
}

function workflowRecordVisible(
  ops: InsuranceOpsState,
  insurerId: string,
  record: { insurerId?: string; claimId?: string; accidentId?: string }
): boolean {
  if (insurerId === PLATFORM_DENY_SCOPE) return false;
  if (record.insurerId) return record.insurerId === insurerId;
  if (record.claimId) {
    const resolved = workflowClaimInsurerId(ops, record.claimId);
    if (resolved) return resolved === insurerId;
  }
  if (record.accidentId) {
    const accident = ops.accidents.find(
      (entry) => entry.id === record.accidentId
    );
    if (accident) return accidentVisibleToInsurer(ops, accident, insurerId);
  }
  return false;
}

export function scopeWorkflowForInsurer(
  workflow: StaffWorkflowState,
  ops: InsuranceOpsState,
  insurerId: string | undefined,
  options?: { allowOpenTendersForGarage?: boolean }
): StaffWorkflowState {
  if (!insurerId) return workflow;

  const repairs = workflow.repairs.filter(
    (repair) =>
      workflowRecordVisible(ops, insurerId, repair) ||
      (options?.allowOpenTendersForGarage && repair.status === "Tender Open")
  );
  const repairIds = new Set(repairs.map((repair) => repair.id));

  return {
    ...workflow,
    repairs,
    garageQuotes: workflow.garageQuotes.filter((quote) =>
      repairIds.has(quote.repairId)
    ),
    settlements: workflow.settlements.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
    recoveries: workflow.recoveries.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
    premiumRules: workflow.premiumRules.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
    fraudCases: workflow.fraudCases.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
    aiAssessments: workflow.aiAssessments.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
    evidenceReviews: workflow.evidenceReviews.filter((item) =>
      workflowRecordVisible(ops, insurerId, item)
    ),
  };
}
