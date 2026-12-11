"use client";

import {
  EMPTY_WORKFLOW,
  createAiAssessment,
  assignFraudInvestigation,
  createFraudCase,
  setFraudInvestigationStatus,
  submitFraudInvestigationReport,
  createGarage,
  updateGarageProfile,
  approvePremiumRule,
  createPremiumRule,
  returnPremiumRule,
  submitPremiumRule,
  createRecoveryCase,
  authorizeSettlementPayment,
  createSettlement,
  normalizeWorkflow,
  prepareSettlementPayment,
  processSettlementPayment,
  recordEvidenceReview as recordEvidenceReviewCore,
  recordRecoveryPayment,
  retryFailedSettlementPayment,
  setAiAssessorDecision,
  setFraudOutcome,
  setGarageStatus,
  setRecoveryStatus,
  setSettlementStatus,
  type GarageStatus,
  type RecoveryStatus,
  type RepairStatus,
  type SettlementStatus,
  type StaffWorkflowState,
} from "./staff-workflow-core";
import {
  awardGarageQuote,
  beginQuoteEvaluation,
  completeRepair,
  createRepairRequest,
  publishRepairTender,
  recordRepairProgress,
  startRepairWork,
  submitGarageQuote,
} from "./repair-operations-core";

export { EMPTY_WORKFLOW };

const KEY = "accisure.staffWorkflow.v1";
const listeners = new Set<() => void>();
let cached = "";
let state = EMPTY_WORKFLOW;

function read(): StaffWorkflowState {
  if (typeof window === "undefined") return EMPTY_WORKFLOW;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return EMPTY_WORKFLOW;
  if (raw === cached) return state;
  try {
    state = normalizeWorkflow(JSON.parse(raw));
    cached = raw;
    return state;
  } catch {
    return EMPTY_WORKFLOW;
  }
}

function write(next: StaffWorkflowState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  listeners.forEach((listener) => listener());
}

export function subscribeWorkflow(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readWorkflow() {
  return read();
}

function apply(
  result: { ok: boolean; state: StaffWorkflowState; id?: string; error?: string }
) {
  if (result.ok) write(result.state);
  return result;
}

export function saveGarage(
  actorId: string,
  input: Parameters<typeof createGarage>[2]
) {
  return apply(createGarage(read(), actorId, input));
}

export function saveGarageProfile(
  garageId: string,
  input: Parameters<typeof updateGarageProfile>[2]
) {
  return apply(updateGarageProfile(read(), garageId, input));
}

export function changeGarageStatus(garageId: string, status: GarageStatus) {
  return apply(setGarageStatus(read(), garageId, status));
}

export function saveRepairRequest(
  actorId: string,
  input: Parameters<typeof createRepairRequest>[2]
) {
  return apply(createRepairRequest(read(), actorId, input));
}

export function openRepairTender(repairId: string, actorId: string) {
  return apply(publishRepairTender(read(), repairId, actorId));
}

export function submitRepairQuote(
  actorId: string,
  input: Parameters<typeof submitGarageQuote>[2]
) {
  return apply(submitGarageQuote(read(), actorId, input));
}

export function startRepairEvaluation(repairId: string) {
  return apply(beginQuoteEvaluation(read(), repairId));
}

export function approveRepairGarage(
  repairId: string,
  quoteId: string,
  actorId: string
) {
  return apply(awardGarageQuote(read(), repairId, quoteId, actorId));
}

export function beginAssignedRepair(repairId: string) {
  return apply(startRepairWork(read(), repairId));
}

export function saveRepairProgress(repairId: string, notes: string) {
  return apply(recordRepairProgress(read(), repairId, notes));
}

export function finishRepair(
  repairId: string,
  input: Parameters<typeof completeRepair>[2]
) {
  return apply(completeRepair(read(), repairId, input));
}

export function saveSettlement(
  actorId: string,
  input: Parameters<typeof createSettlement>[2]
) {
  return apply(createSettlement(read(), actorId, input));
}

export function changeSettlementStatus(
  settlementId: string,
  status: SettlementStatus,
  actorId: string
) {
  return apply(setSettlementStatus(read(), settlementId, status, actorId));
}

export function preparePayment(
  settlementId: string,
  paymentMethod: string
) {
  return apply(prepareSettlementPayment(read(), settlementId, { paymentMethod }));
}

export function authorizePayment(settlementId: string, actorId: string) {
  return apply(authorizeSettlementPayment(read(), settlementId, actorId));
}

export function processPayment(
  settlementId: string,
  actorId: string,
  result: "Paid" | "Failed" = "Paid"
) {
  return apply(processSettlementPayment(read(), settlementId, actorId, result));
}

export function retryFailedPayment(settlementId: string, actorId: string) {
  return apply(retryFailedSettlementPayment(read(), settlementId, actorId));
}

export function saveRecoveryCase(
  actorId: string,
  input: Parameters<typeof createRecoveryCase>[2]
) {
  return apply(createRecoveryCase(read(), actorId, input));
}

export function addRecoveryPayment(recoveryId: string, amount: number) {
  return apply(recordRecoveryPayment(read(), recoveryId, amount));
}

export function changeRecoveryStatus(
  recoveryId: string,
  status: RecoveryStatus
) {
  return apply(setRecoveryStatus(read(), recoveryId, status));
}

export function savePremiumRule(
  actorId: string,
  input: Parameters<typeof createPremiumRule>[2]
) {
  return apply(createPremiumRule(read(), actorId, input));
}

export function submitPremiumRuleForApproval(ruleId: string, actorId: string) {
  return apply(submitPremiumRule(read(), ruleId, actorId));
}

export function approvePremiumRuleForActivation(
  ruleId: string,
  actorId: string,
  roles: readonly string[]
) {
  return apply(approvePremiumRule(read(), ruleId, actorId, roles));
}

export function returnPremiumRuleToDraft(
  ruleId: string,
  actorId: string,
  roles: readonly string[]
) {
  return apply(returnPremiumRule(read(), ruleId, actorId, roles));
}

export function saveFraudCase(
  actorId: string,
  input: Parameters<typeof createFraudCase>[2]
) {
  return apply(createFraudCase(read(), actorId, input));
}

export function assignInvestigation(
  caseId: string,
  actorId: string,
  investigatorAccountId: string
) {
  return apply(
    assignFraudInvestigation(read(), caseId, actorId, investigatorAccountId)
  );
}

export function changeInvestigationStatus(
  caseId: string,
  status: Parameters<typeof setFraudInvestigationStatus>[2],
  notes?: string
) {
  return apply(setFraudInvestigationStatus(read(), caseId, status, notes));
}

export function submitInvestigationReport(
  caseId: string,
  input: Parameters<typeof submitFraudInvestigationReport>[2]
) {
  return apply(submitFraudInvestigationReport(read(), caseId, input));
}

export function changeFraudOutcome(
  caseId: string,
  outcome: Parameters<typeof setFraudOutcome>[2],
  notes?: string
) {
  return apply(setFraudOutcome(read(), caseId, outcome, notes));
}

export function saveAiAssessment(
  actorId: string,
  input: Parameters<typeof createAiAssessment>[2]
) {
  return apply(createAiAssessment(read(), actorId, input));
}

export function changeAiAssessorDecision(
  assessmentId: string,
  decision: Parameters<typeof setAiAssessorDecision>[2],
  notes: string
) {
  return apply(setAiAssessorDecision(read(), assessmentId, decision, notes));
}

export function recordEvidenceReview(
  actorId: string,
  input: Parameters<typeof recordEvidenceReviewCore>[2]
) {
  return apply(recordEvidenceReviewCore(read(), actorId, input));
}

export type { RepairStatus, StaffWorkflowState };
