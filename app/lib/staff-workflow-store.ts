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
  type PremiumRule,
  type Settlement,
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

import { BACKEND_SESSION_EVENT } from "./backend-session";
import * as crmApi from "./crm-api";
import * as financeApi from "./finance-api";
import { isCompanyApiSession, nestErrorMessage } from "./nest-fetch";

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

const NO_RULES: PremiumRule[] = [];
const NO_SETTLEMENTS: Settlement[] = [];
/** Server records for a Nest company session; never written to browser storage. */
let remoteRules: PremiumRule[] | null = null;
let remoteSettlements: Settlement[] | null = null;
let remoteLoad = 0;
let merged: {
  base: StaffWorkflowState;
  rules: PremiumRule[];
  settlements: Settlement[];
  view: StaffWorkflowState;
} | null = null;

function notify() {
  listeners.forEach((listener) => listener());
}

function write(next: StaffWorkflowState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  notify();
}

if (typeof window !== "undefined") {
  window.addEventListener(BACKEND_SESSION_EVENT, () => {
    remoteRules = null;
    remoteSettlements = null;
    remoteLoad += 1;
    notify();
  });
}

export function subscribeWorkflow(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stable references matter: `useSyncExternalStore` compares snapshots by identity. */
export function readWorkflow() {
  const base = read();
  if (!isCompanyApiSession()) return base;
  const rules = remoteRules ?? NO_RULES;
  const settlements = remoteSettlements ?? NO_SETTLEMENTS;
  if (
    !merged ||
    merged.base !== base ||
    merged.rules !== rules ||
    merged.settlements !== settlements
  ) {
    merged = {
      base,
      rules,
      settlements,
      view: { ...base, premiumRules: rules, settlements },
    };
  }
  return merged.view;
}

export type PremiumRuleResult = { ok: boolean; id?: string; error?: string };

/** Loads the company's premium rules; a no-op outside a Nest company session. */
export async function syncPremiumRulesFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession()) return { ok: true };
  const load = ++remoteLoad;
  try {
    const rules = await crmApi.listPremiumRules();
    if (load === remoteLoad) {
      remoteRules = rules;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

async function changeRemoteRule(
  ruleId: string,
  call: () => Promise<void>
): Promise<PremiumRuleResult> {
  try {
    await call();
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
  await syncPremiumRulesFromServer();
  return { ok: true, id: ruleId };
}

/** Loads the company's settlements; a no-op outside a Nest company session. */
export async function syncSettlementsFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession()) return { ok: true };
  const load = ++remoteLoad;
  try {
    const settlements = await financeApi.listSettlements();
    if (load === remoteLoad) {
      remoteSettlements = settlements;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

async function changeRemoteSettlement(
  settlementId: string,
  call: () => Promise<unknown>
): Promise<PremiumRuleResult> {
  try {
    await call();
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
  await syncSettlementsFromServer();
  return { ok: true, id: settlementId };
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

export async function saveSettlement(
  actorId: string,
  input: Parameters<typeof createSettlement>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createSettlement(read(), actorId, input));
  }
  const checked = createSettlement(EMPTY_WORKFLOW, actorId, input);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const settlement = await financeApi.createSettlement(input);
    await syncSettlementsFromServer();
    return { ok: true, id: settlement.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function changeSettlementStatus(
  settlementId: string,
  status: SettlementStatus,
  actorId: string,
  note?: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setSettlementStatus(read(), settlementId, status, actorId));
  }
  const reason = note?.trim();
  if (status === "Submitted") {
    return changeRemoteSettlement(settlementId, () => financeApi.submitSettlement(settlementId, reason));
  }
  if (status === "Approved") {
    return changeRemoteSettlement(settlementId, () => financeApi.approveSettlement(settlementId, reason));
  }
  if (status === "Returned") {
    if (!reason) return { ok: false, error: "Give a reason before returning this settlement." };
    return changeRemoteSettlement(settlementId, () => financeApi.returnSettlement(settlementId, reason));
  }
  if (status === "Reversed") {
    if (!reason) return { ok: false, error: "Give a reason before reversing this settlement." };
    return changeRemoteSettlement(settlementId, () => financeApi.reverseSettlement(settlementId, reason));
  }
  return { ok: false, error: "That settlement action is not available." };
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

export async function processPayment(
  settlementId: string,
  actorId: string,
  result: "Paid" | "Failed" = "Paid"
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(processSettlementPayment(read(), settlementId, actorId, result));
  }
  if (result !== "Paid") {
    return { ok: false, error: "The payment rail records a failed payout. Use Retry if you need another attempt." };
  }
  return changeRemoteSettlement(settlementId, () => financeApi.processSettlementPayment(settlementId));
}

export async function retryFailedPayment(
  settlementId: string,
  _actorId: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(retryFailedSettlementPayment(read(), settlementId, _actorId));
  }
  return changeRemoteSettlement(settlementId, () => financeApi.retrySettlementPayment(settlementId));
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

export async function savePremiumRule(
  actorId: string,
  input: Parameters<typeof createPremiumRule>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createPremiumRule(read(), actorId, input));
  }
  const checked = createPremiumRule(EMPTY_WORKFLOW, actorId, input);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const rule = await crmApi.createPremiumRule(input);
    await syncPremiumRulesFromServer();
    return { ok: true, id: rule.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function submitPremiumRuleForApproval(
  ruleId: string,
  actorId: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(submitPremiumRule(read(), ruleId, actorId));
  }
  return changeRemoteRule(ruleId, () => crmApi.submitPremiumRule(ruleId));
}

export async function approvePremiumRuleForActivation(
  ruleId: string,
  actorId: string,
  roles: readonly string[]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(approvePremiumRule(read(), ruleId, actorId, roles));
  }
  return changeRemoteRule(ruleId, () => crmApi.approvePremiumRule(ruleId));
}

export async function returnPremiumRuleToDraft(
  ruleId: string,
  actorId: string,
  roles: readonly string[]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(returnPremiumRule(read(), ruleId, actorId, roles));
  }
  return changeRemoteRule(ruleId, () => crmApi.returnPremiumRule(ruleId));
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
