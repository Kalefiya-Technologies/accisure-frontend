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
  type AiAssessment,
  type AiAssessorDecision,
  type FraudCase,
  type Garage,
  type GarageQuote,
  type GarageStatus,
  type RepairJob,
  type RecoveryStatus,
  type RepairStatus,
  type SettlementStatus,
  type PremiumRule,
  type RecoveryCase,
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
import * as assessmentsApi from "./assessments-api";
import * as crmApi from "./crm-api";
import * as financeApi from "./finance-api";
import * as garagesApi from "./garages-api";
import * as investigationsApi from "./investigations-api";
import * as recoveryApi from "./recovery-api";
import {
  isCompanyApiSession,
  isGarageApiSession,
  isGarageSupplierSession,
  nestErrorMessage,
} from "./nest-fetch";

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
const NO_RECOVERIES: RecoveryCase[] = [];
const NO_ASSESSMENTS: AiAssessment[] = [];
const NO_GARAGES: Garage[] = [];
const NO_REPAIRS: RepairJob[] = [];
const NO_QUOTES: GarageQuote[] = [];
const NO_FRAUD_CASES: FraudCase[] = [];
/** Server records for a Nest session; never written to browser storage. */
let remoteRules: PremiumRule[] | null = null;
let remoteSettlements: Settlement[] | null = null;
let remoteRecoveries: RecoveryCase[] | null = null;
let remoteAssessments: AiAssessment[] | null = null;
let remoteGarages: Garage[] | null = null;
let remoteSupplier: garagesApi.NestGarageSupplier | null = null;
let remoteRepairs: RepairJob[] | null = null;
let remoteQuotes: GarageQuote[] | null = null;
let remoteFraudCases: FraudCase[] | null = null;
let remoteLoad = 0;
let remoteRecoveryLoad = 0;
let remoteAssessmentLoad = 0;
let remoteGarageLoad = 0;
let remoteSupplierLoad = 0;
let remoteRepairLoad = 0;
let remoteInvestigationLoad = 0;
let merged: {
  base: StaffWorkflowState;
  rules: PremiumRule[];
  settlements: Settlement[];
  recoveries: RecoveryCase[];
  assessments: AiAssessment[];
  garages: Garage[];
  repairs: RepairJob[];
  quotes: GarageQuote[];
  fraudCases: FraudCase[];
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
    remoteRecoveries = null;
    remoteAssessments = null;
    remoteGarages = null;
    remoteSupplier = null;
    remoteRepairs = null;
    remoteQuotes = null;
    remoteFraudCases = null;
    remoteLoad += 1;
    remoteRecoveryLoad += 1;
    remoteAssessmentLoad += 1;
    remoteGarageLoad += 1;
    remoteSupplierLoad += 1;
    remoteRepairLoad += 1;
    remoteInvestigationLoad += 1;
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
  if (!isCompanyApiSession() && !isGarageApiSession()) return base;
  const rules = remoteRules ?? NO_RULES;
  const settlements = remoteSettlements ?? NO_SETTLEMENTS;
  const recoveries = remoteRecoveries ?? NO_RECOVERIES;
  const assessments = remoteAssessments ?? NO_ASSESSMENTS;
  const garages = remoteGarages ?? NO_GARAGES;
  const repairs = remoteRepairs ?? NO_REPAIRS;
  const quotes = remoteQuotes ?? NO_QUOTES;
  const fraudCases = remoteFraudCases ?? NO_FRAUD_CASES;
  if (
    !merged ||
    merged.base !== base ||
    merged.rules !== rules ||
    merged.settlements !== settlements ||
    merged.recoveries !== recoveries ||
    merged.assessments !== assessments ||
    merged.garages !== garages ||
    merged.repairs !== repairs ||
    merged.quotes !== quotes ||
    merged.fraudCases !== fraudCases
  ) {
    merged = {
      base,
      rules,
      settlements,
      recoveries,
      assessments,
      garages,
      repairs,
      quotes,
      fraudCases,
      view: {
        ...base,
        premiumRules: rules,
        settlements,
        recoveries,
        aiAssessments: assessments,
        garages,
        repairs,
        garageQuotes: quotes,
        fraudCases,
      },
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

export function readGarageSupplier(): garagesApi.NestGarageSupplier | null {
  if (!isGarageSupplierSession()) return null;
  return remoteSupplier;
}

export async function syncGarageSupplierFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isGarageSupplierSession()) return { ok: true };
  const load = ++remoteSupplierLoad;
  try {
    const supplier = await garagesApi.getOwnGarageSupplier();
    if (load === remoteSupplierLoad) {
      remoteSupplier = supplier;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function syncGaragesFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession() && !isGarageApiSession()) return { ok: true };
  if (isGarageSupplierSession()) {
    return syncGarageSupplierFromServer();
  }
  const load = ++remoteGarageLoad;
  try {
    const garages = isGarageApiSession()
      ? [await garagesApi.getOwnGarage()]
      : await garagesApi.listCompanyGarages();
    if (load === remoteGarageLoad) {
      remoteGarages = garages;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function syncRepairsFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession() && !isGarageApiSession()) return { ok: true };
  const load = ++remoteRepairLoad;
  try {
    const result = isGarageApiSession()
      ? await garagesApi.listGarageRepairs()
      : await garagesApi.listCompanyRepairs();
    if (load === remoteRepairLoad) {
      remoteRepairs = result.repairs;
      remoteQuotes = result.quotes;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveGarage(
  actorId: string,
  input: Parameters<typeof createGarage>[2] & { managerEmail?: string }
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createGarage(read(), actorId, input));
  }
  const managerEmail = (input.managerEmail ?? "").trim();
  if (!managerEmail) {
    return { ok: false, error: "Enter the garage manager's email address." };
  }
  try {
    const created = await garagesApi.createCompanyGarage({
      name: input.name,
      city: input.city,
      region: input.region,
      phone: input.phone,
      serviceCategories: input.serviceCategories,
      managerEmail,
    });
    await syncGaragesFromServer();
    return { ok: true, id: created.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveGarageProfile(
  garageId: string,
  input: Parameters<typeof updateGarageProfile>[2]
): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return apply(updateGarageProfile(read(), garageId, input));
  }
  try {
    await garagesApi.updateOwnGarage({
      name: input.name,
      city: input.city,
      region: input.region,
      phone: input.phone,
      serviceCategories: input.serviceCategories,
    });
    await syncGaragesFromServer();
    return { ok: true, id: garageId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function changeGarageStatus(
  garageId: string,
  status: GarageStatus
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setGarageStatus(read(), garageId, status));
  }
  try {
    if (status === "Approved") {
      await garagesApi.approveCompanyGarage(garageId);
    } else if (status === "Deactivated") {
      await garagesApi.suspendCompanyGarage(garageId);
    } else {
      return { ok: false, error: "That garage status action is not available." };
    }
    await syncGaragesFromServer();
    return { ok: true, id: garageId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function verifyGarageRecord(
  garageId: string,
  decision: "VERIFIED" | "REJECTED",
  note: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return { ok: true, id: garageId };
  }
  if (!note.trim()) {
    return { ok: false, error: "Enter a verification note." };
  }
  try {
    await garagesApi.verifyCompanyGarage(garageId, decision, note.trim());
    await syncGaragesFromServer();
    return { ok: true, id: garageId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveRepairRequest(
  actorId: string,
  input: Parameters<typeof createRepairRequest>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createRepairRequest(read(), actorId, input));
  }
  try {
    const created = await garagesApi.createCompanyRepair(
      input.claimId,
      input.damageSummary
    );
    await syncRepairsFromServer();
    return { ok: true, id: created.repair.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function openRepairTender(repairId: string, actorId: string) {
  if (isCompanyApiSession()) {
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  }
  return apply(publishRepairTender(read(), repairId, actorId));
}

export async function joinRepairTender(repairId: string): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return { ok: true, id: repairId };
  }
  try {
    await garagesApi.joinGarageRepairTender(repairId);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function submitRepairQuote(
  actorId: string,
  input: Parameters<typeof submitGarageQuote>[2]
): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return apply(submitGarageQuote(read(), actorId, input));
  }
  try {
    await garagesApi.submitGarageRepairQuote(input.repairId, {
      repairCost: input.repairCost,
      spareParts: input.spareParts,
      laborCost: input.laborCost,
      estimatedCompletionTime: input.estimatedCompletionTime,
      repairApproach: input.repairApproach,
    });
    await syncRepairsFromServer();
    return { ok: true, id: input.repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function startRepairEvaluation(repairId: string): Promise<PremiumRuleResult> {
  if (isCompanyApiSession()) {
    try {
      await garagesApi.evaluateCompanyRepair(repairId);
      await syncRepairsFromServer();
      return { ok: true, id: repairId };
    } catch (error) {
      return { ok: false, error: nestErrorMessage(error) };
    }
  }
  return apply(beginQuoteEvaluation(read(), repairId));
}

export async function approveRepairGarage(
  repairId: string,
  quoteId: string,
  actorId: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(awardGarageQuote(read(), repairId, quoteId, actorId));
  }
  try {
    await garagesApi.selectCompanyRepairQuote(repairId, quoteId);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function beginAssignedRepair(repairId: string): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return apply(startRepairWork(read(), repairId));
  }
  try {
    await garagesApi.startGarageRepair(repairId);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveRepairProgress(
  repairId: string,
  notes: string
): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return apply(recordRepairProgress(read(), repairId, notes));
  }
  try {
    await garagesApi.recordGarageRepairProgress(repairId, notes);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function finishRepair(
  repairId: string,
  input: Parameters<typeof completeRepair>[2]
): Promise<PremiumRuleResult> {
  if (!isGarageApiSession()) {
    return apply(completeRepair(read(), repairId, input));
  }
  try {
    await garagesApi.submitGarageRepairReview(repairId, input);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function reviewRepairCompletion(
  repairId: string,
  decision: "ACCEPT" | "RETURN",
  note?: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return { ok: true, id: repairId };
  }
  try {
    await garagesApi.reviewCompanyRepair(repairId, decision, note);
    await syncRepairsFromServer();
    return { ok: true, id: repairId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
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
  if (isCompanyApiSession()) {
    return {
      ok: false,
      error:
        "Payment preparation is local-demo only. Process the payout from finance; Nest records the rail outcome.",
    };
  }
  return apply(prepareSettlementPayment(read(), settlementId, { paymentMethod }));
}

export function authorizePayment(settlementId: string, actorId: string) {
  if (isCompanyApiSession()) {
    return {
      ok: false,
      error:
        "Payment authorization is local-demo only. Use Process payment when the settlement is approved in Nest.",
    };
  }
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

/** Loads the company's recovery cases; a no-op outside a Nest company session. */
export async function syncRecoveriesFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession()) return { ok: true };
  const load = ++remoteRecoveryLoad;
  try {
    const recoveries = await recoveryApi.listRecoveryCases();
    if (load === remoteRecoveryLoad) {
      remoteRecoveries = recoveries;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

async function changeRemoteRecovery(
  recoveryId: string,
  call: () => Promise<unknown>
): Promise<PremiumRuleResult> {
  try {
    await call();
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
  await syncRecoveriesFromServer();
  return { ok: true, id: recoveryId };
}

export async function saveRecoveryCase(
  actorId: string,
  input: Parameters<typeof createRecoveryCase>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createRecoveryCase(read(), actorId, input));
  }
  const checked = createRecoveryCase(EMPTY_WORKFLOW, actorId, input);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const created = await recoveryApi.createRecoveryCase(input);
    await syncRecoveriesFromServer();
    return { ok: true, id: created.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function addRecoveryPayment(
  recoveryId: string,
  amount: number,
  reference = ""
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(recordRecoveryPayment(read(), recoveryId, amount));
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Payment amount must be greater than zero." };
  }
  if (!reference.trim()) {
    return { ok: false, error: "Enter the payment reference." };
  }
  const current = remoteRecoveries?.find((entry) => entry.id === recoveryId);
  if (current && (current.status === "Open")) {
    return {
      ok: false,
      error: "Send the recovery notice before recording a payment.",
    };
  }
  return changeRemoteRecovery(recoveryId, () =>
    recoveryApi.recordRecoveryCollection(recoveryId, { amount, reference })
  );
}

export async function changeRecoveryStatus(
  recoveryId: string,
  status: RecoveryStatus,
  note?: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setRecoveryStatus(read(), recoveryId, status));
  }
  const reason = note?.trim();
  if (status === "Notice sent") {
    return changeRemoteRecovery(recoveryId, () =>
      recoveryApi.issueRecoveryNotice(recoveryId, reason)
    );
  }
  if (status === "Written off") {
    if (!reason) {
      return { ok: false, error: "Give a reason before writing off this case." };
    }
    return changeRemoteRecovery(recoveryId, () =>
      recoveryApi.writeOffRecoveryCase(recoveryId, reason)
    );
  }
  if (status === "Closed") {
    return changeRemoteRecovery(recoveryId, () =>
      recoveryApi.closeRecoveryCase(recoveryId, reason)
    );
  }
  return {
    ok: false,
    error:
      "Partial and Collected are set automatically as payments are recorded.",
  };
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

export async function syncInvestigationsFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession()) return { ok: true };
  const load = ++remoteInvestigationLoad;
  try {
    const cases = await investigationsApi.listInvestigations();
    if (load === remoteInvestigationLoad) {
      remoteFraudCases = cases;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveFraudCase(
  actorId: string,
  input: Parameters<typeof createFraudCase>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createFraudCase(read(), actorId, input));
  }
  try {
    const created = await investigationsApi.flagClaimInvestigation({
      claimId: input.claimId,
      reasons: input.reasons,
      notes: input.notes,
      riskIndicators: input.riskIndicators,
    });
    if (input.assignedInvestigatorId) {
      await investigationsApi.assignCaseInvestigator(created.id, {
        investigatorId: input.assignedInvestigatorId,
        note: input.notes?.trim() || "Assigned on creation.",
        expectedUpdatedAt: created.updatedAt,
      });
    }
    await syncInvestigationsFromServer();
    return { ok: true, id: created.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function assignInvestigation(
  caseId: string,
  actorId: string,
  investigatorAccountId: string,
  note = "Assigned investigator."
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(
      assignFraudInvestigation(read(), caseId, actorId, investigatorAccountId)
    );
  }
  const current = remoteFraudCases?.find((entry) => entry.id === caseId);
  if (!current) {
    return { ok: false, error: "Investigation not loaded. Refresh and try again." };
  }
  try {
    await investigationsApi.assignCaseInvestigator(caseId, {
      investigatorId: investigatorAccountId,
      note: note.trim() || "Assigned investigator.",
      expectedUpdatedAt: current.updatedAt,
    });
    await syncInvestigationsFromServer();
    return { ok: true, id: caseId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function changeInvestigationStatus(
  caseId: string,
  status: Parameters<typeof setFraudInvestigationStatus>[2],
  notes?: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setFraudInvestigationStatus(read(), caseId, status, notes));
  }
  const current = remoteFraudCases?.find((entry) => entry.id === caseId);
  if (!current) {
    return { ok: false, error: "Investigation not loaded. Refresh and try again." };
  }
  const note = notes?.trim() || `Status updated to ${status}.`;
  try {
    if (status === "Under Investigation") {
      if (current.investigationStatus === "Report Submitted") {
        await investigationsApi.returnCaseReport(caseId, {
          note,
          expectedUpdatedAt: current.updatedAt,
        });
      } else {
        const action =
          current.investigationStatus === "Awaiting Evidence" ? "resume" : "start";
        await investigationsApi.progressInvestigation(caseId, {
          action,
          note,
          expectedUpdatedAt: current.updatedAt,
        });
      }
    } else if (status === "Awaiting Evidence") {
      await investigationsApi.progressInvestigation(caseId, {
        action: "await_evidence",
        note,
        expectedUpdatedAt: current.updatedAt,
      });
    } else {
      return {
        ok: false,
        error: "Use Submit investigation report or Close buttons for this transition.",
      };
    }
    await syncInvestigationsFromServer();
    return { ok: true, id: caseId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function submitInvestigationReport(
  caseId: string,
  input: Parameters<typeof submitFraudInvestigationReport>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(submitFraudInvestigationReport(read(), caseId, input));
  }
  const current = remoteFraudCases?.find((entry) => entry.id === caseId);
  if (!current) {
    return { ok: false, error: "Investigation not loaded. Refresh and try again." };
  }
  try {
    await investigationsApi.submitCaseReport(caseId, {
      findings: input.findings,
      note: input.notes?.trim() || "Investigation report submitted.",
      expectedUpdatedAt: current.updatedAt,
    });
    await syncInvestigationsFromServer();
    return { ok: true, id: caseId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function changeFraudOutcome(
  caseId: string,
  outcome: Parameters<typeof setFraudOutcome>[2],
  notes?: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setFraudOutcome(read(), caseId, outcome, notes));
  }
  if (outcome === "Open") {
    return { ok: false, error: "Select a closing outcome." };
  }
  const current = remoteFraudCases?.find((entry) => entry.id === caseId);
  if (!current) {
    return { ok: false, error: "Investigation not loaded. Refresh and try again." };
  }
  const note = notes?.trim() || "";
  if (!note) {
    return { ok: false, error: "Enter a note before recording the outcome." };
  }
  try {
    await investigationsApi.recordCaseOutcome(caseId, {
      outcome,
      note,
      expectedUpdatedAt: current.updatedAt,
    });
    await syncInvestigationsFromServer();
    return { ok: true, id: caseId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function dismissInvestigationCase(
  caseId: string,
  notes: string
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setFraudOutcome(read(), caseId, "Cleared", notes));
  }
  const current = remoteFraudCases?.find((entry) => entry.id === caseId);
  if (!current) {
    return { ok: false, error: "Investigation not loaded. Refresh and try again." };
  }
  try {
    await investigationsApi.dismissCase(caseId, {
      note: notes,
      expectedUpdatedAt: current.updatedAt,
    });
    await syncInvestigationsFromServer();
    return { ok: true, id: caseId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function syncAssessmentsFromServer(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isCompanyApiSession()) return { ok: true };
  const load = ++remoteAssessmentLoad;
  try {
    const rows = await assessmentsApi.listAssessments();
    if (load === remoteAssessmentLoad) {
      remoteAssessments = rows;
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function saveAiAssessment(
  actorId: string,
  input: Parameters<typeof createAiAssessment>[2]
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(createAiAssessment(read(), actorId, input));
  }
  const checked = createAiAssessment(EMPTY_WORKFLOW, actorId, input);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const created = await assessmentsApi.createAssessment(input.claimId, {
      damageTypes: input.damageTypes,
      severity: input.severity,
      confidence: input.confidence,
      suggestedParts: input.suggestedParts,
      explanation: input.explanation,
    });
    await syncAssessmentsFromServer();
    return { ok: true, id: created.id };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function changeAiAssessorDecision(
  assessmentId: string,
  decision: AiAssessorDecision,
  notes: string,
  edited?: {
    damageTypes?: string;
    severity?: string;
    suggestedParts?: string;
    explanation?: string;
  }
): Promise<PremiumRuleResult> {
  if (!isCompanyApiSession()) {
    return apply(setAiAssessorDecision(read(), assessmentId, decision, notes));
  }
  if (!notes.trim()) {
    return { ok: false, error: "Enter surveyor notes before saving your decision." };
  }
  const current = remoteAssessments?.find((entry) => entry.id === assessmentId);
  if (!current) {
    return { ok: false, error: "Assessment not loaded. Refresh and try again." };
  }
  try {
    await assessmentsApi.decideAssessment(assessmentId, {
      decision,
      note: notes,
      expectedUpdatedAt: current.updatedAt,
      ...edited,
    });
    await syncAssessmentsFromServer();
    return { ok: true, id: assessmentId };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export async function recordEvidenceReview(
  actorId: string,
  input: Parameters<typeof recordEvidenceReviewCore>[2]
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!isCompanyApiSession()) {
    return apply(recordEvidenceReviewCore(read(), actorId, input));
  }
  try {
    const { reviewEvidence } = await import("@/app/lib/assessments-api");
    await reviewEvidence(input.attachmentId, {
      decision: input.decision,
      note: input.note,
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

export type { RepairStatus, StaffWorkflowState };
