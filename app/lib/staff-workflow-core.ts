import { createId } from "@/app/lib/insurance-ops-core";

export type GarageStatus = "Pending" | "Approved" | "Deactivated";
export type RepairStatus =
  | "Assigned"
  | "Estimate Submitted"
  | "Estimate Approved"
  | "Changes Requested"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Rework";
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
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface RepairJob {
  id: string;
  claimId: string;
  garageId: string;
  vehicle: string;
  owner: string;
  estimateAmount: string;
  status: RepairStatus;
  progressNotes: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Settlement {
  id: string;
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
  claimId: string;
  reasons: string;
  notes: string;
  outcome: FraudOutcome;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface AiAssessment {
  id: string;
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
  >
): WorkflowResult {
  const missing =
    requireText(input.name, "Garage name") ||
    requireText(input.city, "City") ||
    requireText(input.phone, "Phone");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const garage: Garage = {
    ...input,
    name: input.name.trim(),
    city: input.city.trim(),
    region: input.region.trim(),
    phone: input.phone.trim(),
    serviceCategories: input.serviceCategories.trim(),
    id: createId("garage"),
    status: "Pending",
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

export function createRepairJob(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<RepairJob, "claimId" | "garageId" | "vehicle" | "owner">
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") ||
    requireText(input.vehicle, "Vehicle");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const job: RepairJob = {
    ...input,
    id: createId("repair"),
    estimateAmount: "",
    status: "Assigned",
    progressNotes: "",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: job.id,
    state: { ...state, repairs: [...state.repairs, job] },
  };
}

export function updateRepairJob(
  state: StaffWorkflowState,
  repairId: string,
  updates: Partial<Pick<RepairJob, "estimateAmount" | "status" | "progressNotes">>
): WorkflowResult {
  const existing = state.repairs.find((entry) => entry.id === repairId);
  if (!existing) return { ok: false, error: "Repair job not found.", state };
  return {
    ok: true,
    id: repairId,
    state: {
      ...state,
      repairs: state.repairs.map((entry) =>
        entry.id === repairId
          ? { ...entry, ...updates, updatedAt: nowIso() }
          : entry
      ),
    },
  };
}

export function createSettlement(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<Settlement, "claimId" | "kind" | "amount" | "breakdown" | "payee">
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
  >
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
  input: Pick<FraudCase, "claimId" | "reasons" | "notes">
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") || requireText(input.reasons, "Flag reasons");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const record: FraudCase = {
    ...input,
    id: createId("fraud"),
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
    state: {
      ...state,
      fraudCases: state.fraudCases.map((entry) =>
        entry.id === caseId
          ? {
              ...entry,
              outcome,
              notes: notes?.trim() ? notes.trim() : entry.notes,
              updatedAt: nowIso(),
            }
          : entry
      ),
    },
  };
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
  >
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

export function normalizeWorkflow(raw: unknown): StaffWorkflowState {
  const value = raw as Partial<StaffWorkflowState> | null;
  return {
    version: 1,
    garages: Array.isArray(value?.garages) ? value.garages : [],
    repairs: Array.isArray(value?.repairs) ? value.repairs : [],
    settlements: Array.isArray(value?.settlements) ? value.settlements : [],
    recoveries: Array.isArray(value?.recoveries) ? value.recoveries : [],
    premiumRules: Array.isArray(value?.premiumRules) ? value.premiumRules : [],
    fraudCases: Array.isArray(value?.fraudCases) ? value.fraudCases : [],
    aiAssessments: Array.isArray(value?.aiAssessments) ? value.aiAssessments : [],
    evidenceReviews: Array.isArray(value?.evidenceReviews)
      ? value.evidenceReviews
      : [],
  };
}
