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
  | "Processing"
  | "Paid"
  | "Failed"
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
  /** Configured payout rail; amount is immutable after settlement approval. */
  paymentMethod: string;
  paymentReference: string;
  paymentProcessedAt: string;
  paymentAuthorizedBy: string;
  lastPaymentAttemptAt: string;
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

export type PremiumRuleStatus =
  | "Draft"
  | "Pending Approval"
  | "Active"
  | "Expired"
  | "Superseded";

export type PremiumAmountType = "Percentage" | "Fixed amount";

export interface PremiumRule {
  id: string;
  insurerId?: string;
  name: string;
  /** Motor product family, e.g. Motor Private. */
  productType: string;
  /** Coverage such as Comprehensive or Third Party. */
  coverageType: string;
  vehicleCategory: string;
  vehicleUsage: string;
  version: string;
  effectiveDate: string;
  effectiveEndDate: string;
  baseRate: string;
  rateType: PremiumAmountType;
  deductible: string;
  deductibleType: PremiumAmountType;
  riskLoading: string;
  discountConditions: string;
  minimumPremium: string;
  maximumPremium: string;
  description: string;
  status: PremiumRuleStatus;
  approvedBy: string;
  approvedAt: string;
  createdAt: string;
  updatedAt: string;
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
  referenceNumber?: string;
  finalDamageTypes?: string;
  finalSeverity?: string;
  finalSuggestedParts?: string;
  finalExplanation?: string;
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
    paymentMethod?: string;
  }
): WorkflowResult {
  const missing =
    requireText(input.claimId, "Claim") || requireText(input.amount, "Amount");
  if (missing) return { ok: false, error: missing, state };
  const timestamp = nowIso();
  const settlement: Settlement = {
    claimId: input.claimId.trim(),
    kind: input.kind,
    amount: input.amount.trim(),
    breakdown: (input.breakdown ?? "").trim(),
    payee: (input.payee ?? "").trim(),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    id: createId("settlement"),
    preparedBy: actorId,
    status: "Draft",
    paymentMethod: (input.paymentMethod ?? "").trim(),
    paymentReference: "",
    paymentProcessedAt: "",
    paymentAuthorizedBy: "",
    lastPaymentAttemptAt: "",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  return {
    ok: true,
    id: settlement.id,
    state: { ...state, settlements: [...state.settlements, settlement] },
  };
}

function patchSettlement(
  state: StaffWorkflowState,
  settlementId: string,
  patch: Partial<Settlement>
): StaffWorkflowState {
  return {
    ...state,
    settlements: state.settlements.map((entry) =>
      entry.id === settlementId
        ? { ...entry, ...patch, updatedAt: nowIso() }
        : entry
    ),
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
    state: patchSettlement(state, settlementId, {
      status,
      approvedBy: status === "Approved" ? actorId : existing.approvedBy,
    }),
  };
}

/** Payment Admin confirms payout details; approved settlement amount stays locked. */
export function prepareSettlementPayment(
  state: StaffWorkflowState,
  settlementId: string,
  input: { paymentMethod: string }
): WorkflowResult {
  const existing = state.settlements.find((entry) => entry.id === settlementId);
  if (!existing) return { ok: false, error: "Settlement not found.", state };
  if (existing.status !== "Approved" && existing.status !== "Failed") {
    return {
      ok: false,
      error: "Only approved (or failed) settlements can be prepared for payment.",
      state,
    };
  }
  const missing = requireText(input.paymentMethod, "Payment method");
  if (missing) return { ok: false, error: missing, state };
  return {
    ok: true,
    id: settlementId,
    state: patchSettlement(state, settlementId, {
      paymentMethod: input.paymentMethod.trim(),
      status: "Approved",
    }),
  };
}

export function authorizeSettlementPayment(
  state: StaffWorkflowState,
  settlementId: string,
  actorId: string
): WorkflowResult {
  const existing = state.settlements.find((entry) => entry.id === settlementId);
  if (!existing) return { ok: false, error: "Settlement not found.", state };
  if (existing.status !== "Approved") {
    return {
      ok: false,
      error: "Authorize payment only after the settlement is approved.",
      state,
    };
  }
  if (!existing.paymentMethod.trim()) {
    return {
      ok: false,
      error: "Payment Administrator must prepare the payment method first.",
      state,
    };
  }
  if (existing.preparedBy === actorId) {
    return {
      ok: false,
      error: "A different authorized approver must authorize this payment.",
      state,
    };
  }
  return {
    ok: true,
    id: settlementId,
    state: patchSettlement(state, settlementId, {
      paymentAuthorizedBy: actorId,
    }),
  };
}

export function processSettlementPayment(
  state: StaffWorkflowState,
  settlementId: string,
  actorId: string,
  result: "Paid" | "Failed" = "Paid"
): WorkflowResult {
  const existing = state.settlements.find((entry) => entry.id === settlementId);
  if (!existing) return { ok: false, error: "Settlement not found.", state };
  if (existing.status === "Paid") {
    return {
      ok: false,
      error: "This settlement is already paid. Duplicate payment blocked.",
      state,
    };
  }
  if (
    existing.status !== "Approved" &&
    existing.status !== "Failed" &&
    existing.status !== "Processing"
  ) {
    return {
      ok: false,
      error:
        "Process payment only for authorized approved, processing, or failed settlements.",
      state,
    };
  }
  if (!existing.paymentMethod.trim()) {
    return {
      ok: false,
      error: "Prepare the payment method before processing.",
      state,
    };
  }
  if (!existing.paymentAuthorizedBy) {
    return {
      ok: false,
      error: "An authorized approver must authorize payment before processing.",
      state,
    };
  }
  const timestamp = nowIso();
  const reference =
    existing.paymentReference ||
    `PAY-${settlementId.replace(/^settlement-?/i, "").slice(0, 8)}-${Date.now()
      .toString(36)
      .toUpperCase()}`;
  return {
    ok: true,
    id: settlementId,
    state: patchSettlement(state, settlementId, {
      status: result,
      paymentReference: reference,
      lastPaymentAttemptAt: timestamp,
      paymentProcessedAt: result === "Paid" ? timestamp : existing.paymentProcessedAt,
      preparedBy: existing.preparedBy || actorId,
    }),
  };
}

export function retryFailedSettlementPayment(
  state: StaffWorkflowState,
  settlementId: string,
  actorId: string
): WorkflowResult {
  const existing = state.settlements.find((entry) => entry.id === settlementId);
  if (!existing) return { ok: false, error: "Settlement not found.", state };
  if (existing.status !== "Failed") {
    return {
      ok: false,
      error:
        existing.status === "Paid" || existing.status === "Processing"
          ? "Duplicate payment blocked for paid or in-flight settlements."
          : "Only failed payments can be safely retried.",
      state,
    };
  }
  const timestamp = nowIso();
  return {
    ok: true,
    id: settlementId,
    state: patchSettlement(state, settlementId, {
      status: "Processing",
      lastPaymentAttemptAt: timestamp,
      paymentReference: `RETRY-${existing.id.slice(-6)}-${Date.now()
        .toString(36)
        .toUpperCase()}`,
      preparedBy: existing.preparedBy || actorId,
    }),
  };
}

export function settlementPaymentCounts(state: StaffWorkflowState) {
  let pendingSettlements = 0;
  let paymentsProcessing = 0;
  let completedPayments = 0;
  let failedPayments = 0;
  let awaitingApproval = 0;
  let totalPaid = 0;

  for (const entry of state.settlements) {
    if (entry.status === "Draft") pendingSettlements += 1;
    if (entry.status === "Submitted") awaitingApproval += 1;
    if (entry.status === "Approved") pendingSettlements += 1;
    if (entry.status === "Processing") paymentsProcessing += 1;
    if (entry.status === "Paid") {
      completedPayments += 1;
      const amount = Number(String(entry.amount).replace(/,/g, "").match(/-?\d+(\.\d+)?/)?.[0]);
      if (Number.isFinite(amount)) totalPaid += amount;
    }
    if (entry.status === "Failed") failedPayments += 1;
  }

  return {
    pendingSettlements,
    paymentsProcessing,
    completedPayments,
    failedPayments,
    awaitingApproval,
    totalPaid,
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
    counterpartyKind?: "ACCISURE" | "EXTERNAL";
    counterpartyCompanyId?: string;
    officialEmail?: string;
  }
): WorkflowResult {
  const missingClaim = requireText(input.claimId, "Claim");
  if (missingClaim) return { ok: false, error: missingClaim, state };
  if (input.counterpartyKind === "ACCISURE") {
    const missingCompany = requireText(
      input.counterpartyCompanyId ?? "",
      "AcciSure insurer"
    );
    if (missingCompany) return { ok: false, error: missingCompany, state };
  } else if (input.counterpartyKind === "EXTERNAL") {
    const missingName = requireText(input.thirdParty, "External insurer legal name");
    if (missingName) return { ok: false, error: missingName, state };
    const email = input.officialEmail?.trim() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        ok: false,
        error: "Enter the external insurer official email.",
        state,
      };
    }
  } else {
    const missingParty = requireText(input.thirdParty, "Responsible party");
    if (missingParty) return { ok: false, error: missingParty, state };
  }
  if (!Number.isFinite(input.amountToRecover) || input.amountToRecover <= 0) {
    return { ok: false, error: "Recovery amount must be greater than zero.", state };
  }
  const timestamp = nowIso();
  const record: RecoveryCase = {
    id: createId("recovery"),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    claimId: input.claimId.trim(),
    thirdParty: (input.thirdParty.trim() || input.counterpartyCompanyId || "").trim(),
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

function nextPremiumRuleVersion(
  state: StaffWorkflowState,
  name: string,
  coverageType: string,
  insurerId?: string
) {
  const related = state.premiumRules.filter(
    (rule) =>
      rule.name.trim().toLowerCase() === name.trim().toLowerCase() &&
      rule.coverageType.trim().toLowerCase() === coverageType.trim().toLowerCase() &&
      (!insurerId || rule.insurerId === insurerId)
  );
  return String(related.length + 1);
}

export function createPremiumRule(
  state: StaffWorkflowState,
  actorId: string,
  input: Pick<
    PremiumRule,
    | "name"
    | "productType"
    | "coverageType"
    | "vehicleCategory"
    | "vehicleUsage"
    | "effectiveDate"
    | "effectiveEndDate"
    | "baseRate"
    | "rateType"
    | "deductible"
    | "deductibleType"
    | "riskLoading"
    | "discountConditions"
    | "minimumPremium"
    | "maximumPremium"
    | "description"
  > & { insurerId?: string; version?: string }
): WorkflowResult {
  const missing =
    requireText(input.name, "Rule name") ||
    requireText(input.productType, "Product type") ||
    requireText(input.coverageType, "Coverage type") ||
    requireText(input.vehicleCategory, "Vehicle category") ||
    requireText(input.baseRate, "Base rate") ||
    requireText(input.effectiveDate, "Effective date");
  if (missing) return { ok: false, error: missing, state };
  const baseRate = Number(String(input.baseRate).replace(/,/g, ""));
  if (!Number.isFinite(baseRate) || baseRate < 0) {
    return {
      ok: false,
      error: "Base rate must be a valid non-negative number.",
      state,
    };
  }
  const timestamp = nowIso();
  const coverageType = input.coverageType.trim();
  const version =
    input.version?.trim() ||
    nextPremiumRuleVersion(state, input.name, coverageType, input.insurerId);
  const rule: PremiumRule = {
    name: input.name.trim(),
    productType: input.productType.trim(),
    coverageType,
    vehicleCategory: input.vehicleCategory.trim(),
    vehicleUsage: (input.vehicleUsage ?? "").trim(),
    version,
    effectiveDate: input.effectiveDate.trim(),
    effectiveEndDate: (input.effectiveEndDate ?? "").trim(),
    baseRate: input.baseRate.trim(),
    rateType: input.rateType === "Fixed amount" ? "Fixed amount" : "Percentage",
    deductible: (input.deductible ?? "").trim(),
    deductibleType:
      input.deductibleType === "Percentage" ? "Percentage" : "Fixed amount",
    riskLoading: (input.riskLoading ?? "").trim(),
    discountConditions: (input.discountConditions ?? "").trim(),
    minimumPremium: (input.minimumPremium ?? "").trim(),
    maximumPremium: (input.maximumPremium ?? "").trim(),
    description: (input.description ?? "").trim(),
    ...(input.insurerId ? { insurerId: input.insurerId } : {}),
    id: createId("premium-rule"),
    status: "Draft",
    approvedBy: "",
    approvedAt: "",
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actorId,
  };
  return {
    ok: true,
    id: rule.id,
    state: { ...state, premiumRules: [...state.premiumRules, rule] },
  };
}

function patchPremiumRule(
  state: StaffWorkflowState,
  ruleId: string,
  patch: Partial<PremiumRule>
): StaffWorkflowState {
  return {
    ...state,
    premiumRules: state.premiumRules.map((entry) =>
      entry.id === ruleId ? { ...entry, ...patch, updatedAt: nowIso() } : entry
    ),
  };
}

export function canApprovePremiumRule(
  roles: readonly string[],
  actorId: string,
  rule: PremiumRule
) {
  if (rule.createdBy === actorId) return false;
  return roles.some(
    (role) => role === "Insurance Officer" || role === "Management"
  );
}

export function submitPremiumRule(
  state: StaffWorkflowState,
  ruleId: string,
  actorId: string
): WorkflowResult {
  const existing = state.premiumRules.find((entry) => entry.id === ruleId);
  if (!existing) return { ok: false, error: "Premium rule not found.", state };
  if (existing.createdBy !== actorId) {
    return {
      ok: false,
      error: "Only the creating underwriter can submit this rule for approval.",
      state,
    };
  }
  if (existing.status !== "Draft") {
    return { ok: false, error: "Only draft rules can be submitted for approval.", state };
  }
  return {
    ok: true,
    id: ruleId,
    state: patchPremiumRule(state, ruleId, { status: "Pending Approval" }),
  };
}

export function approvePremiumRule(
  state: StaffWorkflowState,
  ruleId: string,
  actorId: string,
  roles: readonly string[]
): WorkflowResult {
  const existing = state.premiumRules.find((entry) => entry.id === ruleId);
  if (!existing) return { ok: false, error: "Premium rule not found.", state };
  if (existing.status !== "Pending Approval") {
    return {
      ok: false,
      error: "Only rules pending approval can be activated.",
      state,
    };
  }
  if (!canApprovePremiumRule(roles, actorId, existing)) {
    return {
      ok: false,
      error:
        "An authorized Insurance Manager or Officer must approve. Underwriters cannot activate their own rules.",
      state,
    };
  }
  const timestamp = nowIso();
  const nextRules = state.premiumRules.map((entry) => {
    if (entry.id === ruleId) {
      return {
        ...entry,
        status: "Active" as const,
        approvedBy: actorId,
        approvedAt: timestamp,
        updatedAt: timestamp,
      };
    }
    if (
      entry.status === "Active" &&
      entry.coverageType === existing.coverageType &&
      entry.vehicleCategory === existing.vehicleCategory &&
      entry.id !== ruleId
    ) {
      return {
        ...entry,
        status: "Superseded" as const,
        updatedAt: timestamp,
      };
    }
    return entry;
  });
  return {
    ok: true,
    id: ruleId,
    state: { ...state, premiumRules: nextRules },
  };
}

export function returnPremiumRule(
  state: StaffWorkflowState,
  ruleId: string,
  actorId: string,
  roles: readonly string[]
): WorkflowResult {
  const existing = state.premiumRules.find((entry) => entry.id === ruleId);
  if (!existing) return { ok: false, error: "Premium rule not found.", state };
  if (existing.status !== "Pending Approval") {
    return { ok: false, error: "Only pending rules can be returned.", state };
  }
  if (!canApprovePremiumRule(roles, actorId, existing)) {
    return {
      ok: false,
      error: "Only an authorized Insurance Manager or Officer can return this rule.",
      state,
    };
  }
  return {
    ok: true,
    id: ruleId,
    state: patchPremiumRule(state, ruleId, { status: "Draft" }),
  };
}

export function premiumRuleCounts(state: StaffWorkflowState) {
  let activeRules = 0;
  let draftRules = 0;
  let pendingApproval = 0;
  for (const rule of state.premiumRules) {
    if (rule.status === "Active") activeRules += 1;
    else if (rule.status === "Draft") draftRules += 1;
    else if (rule.status === "Pending Approval") pendingApproval += 1;
  }
  return { activeRules, draftRules, pendingApproval };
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

function normalizePremiumRule(raw: unknown): PremiumRule | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<PremiumRule>;
  const id = workflowText(value.id);
  const name = workflowText(value.name);
  if (!id || !name) return null;
  const legacyProduct = workflowText(value.productType);
  const coverageChoices = [
    "Comprehensive",
    "Third Party",
    "Third Party Fire & Theft",
  ];
  const legacyWasCoverage = coverageChoices.includes(legacyProduct);
  const productType = legacyWasCoverage
    ? "Motor"
    : legacyProduct || "Motor";
  const coverageType =
    workflowText(value.coverageType) ||
    (legacyWasCoverage ? legacyProduct : "Comprehensive");
  return {
    id,
    ...(value.insurerId ? { insurerId: workflowText(value.insurerId) } : {}),
    name,
    productType,
    coverageType,
    vehicleCategory: workflowText(value.vehicleCategory),
    vehicleUsage: workflowText(value.vehicleUsage),
    version: workflowText(value.version) || "1",
    effectiveDate: workflowText(value.effectiveDate),
    effectiveEndDate: workflowText(value.effectiveEndDate),
    baseRate: workflowText(value.baseRate),
    rateType:
      value.rateType === "Fixed amount" ? "Fixed amount" : "Percentage",
    deductible: workflowText(value.deductible),
    deductibleType:
      value.deductibleType === "Percentage" ? "Percentage" : "Fixed amount",
    riskLoading: workflowText(value.riskLoading),
    discountConditions: workflowText(value.discountConditions),
    minimumPremium: workflowText(value.minimumPremium),
    maximumPremium: workflowText(value.maximumPremium),
    description: workflowText(value.description),
    status: (value.status as PremiumRuleStatus | undefined) ?? "Draft",
    approvedBy: workflowText(value.approvedBy),
    approvedAt: workflowText(value.approvedAt),
    createdAt: workflowText(value.createdAt) || nowIso(),
    updatedAt: workflowText(value.updatedAt) || nowIso(),
    createdBy: workflowText(value.createdBy),
  };
}

function normalizeSettlement(raw: unknown): Settlement | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Settlement>;
  const id = workflowText(value.id);
  const claimId = workflowText(value.claimId);
  if (!id || !claimId) return null;
  return {
    id,
    ...(value.insurerId ? { insurerId: workflowText(value.insurerId) } : {}),
    claimId,
    kind: (value.kind as SettlementKind | undefined) ?? "Cash in lieu",
    amount: workflowText(value.amount),
    breakdown: workflowText(value.breakdown),
    preparedBy: workflowText(value.preparedBy),
    ...(value.approvedBy ? { approvedBy: workflowText(value.approvedBy) } : {}),
    payee: workflowText(value.payee),
    status: (value.status as SettlementStatus | undefined) ?? "Draft",
    paymentMethod: workflowText(value.paymentMethod),
    paymentReference: workflowText(value.paymentReference),
    paymentProcessedAt: workflowText(value.paymentProcessedAt),
    paymentAuthorizedBy: workflowText(value.paymentAuthorizedBy),
    lastPaymentAttemptAt: workflowText(value.lastPaymentAttemptAt),
    createdAt: workflowText(value.createdAt) || nowIso(),
    updatedAt: workflowText(value.updatedAt) || nowIso(),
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
    settlements: Array.isArray(value?.settlements)
      ? value.settlements.flatMap((entry) => {
          const settlement = normalizeSettlement(entry);
          return settlement ? [settlement] : [];
        })
      : [],
    recoveries: Array.isArray(value?.recoveries) ? value.recoveries : [],
    premiumRules: Array.isArray(value?.premiumRules)
      ? value.premiumRules.flatMap((entry) => {
          const rule = normalizePremiumRule(entry);
          return rule ? [rule] : [];
        })
      : [],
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

