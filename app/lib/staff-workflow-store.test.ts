// @vitest-environment jsdom

import { beforeEach, expect, test, vi } from "vitest";
import type { PremiumRule, Settlement } from "./staff-workflow-core";

const mocks = vi.hoisted(() => ({
  api: false,
  listPremiumRules: vi.fn(),
  createPremiumRule: vi.fn(),
  submitPremiumRule: vi.fn(),
  approvePremiumRule: vi.fn(),
  returnPremiumRule: vi.fn(),
  listSettlements: vi.fn(),
  createSettlement: vi.fn(),
  submitSettlement: vi.fn(),
  approveSettlement: vi.fn(),
  returnSettlement: vi.fn(),
  processSettlementPayment: vi.fn(),
  retrySettlementPayment: vi.fn(),
  reverseSettlement: vi.fn(),
}));

vi.mock("./crm-api", () => ({
  listPremiumRules: mocks.listPremiumRules,
  createPremiumRule: mocks.createPremiumRule,
  submitPremiumRule: mocks.submitPremiumRule,
  approvePremiumRule: mocks.approvePremiumRule,
  returnPremiumRule: mocks.returnPremiumRule,
}));

vi.mock("./finance-api", () => ({
  listSettlements: mocks.listSettlements,
  createSettlement: mocks.createSettlement,
  submitSettlement: mocks.submitSettlement,
  approveSettlement: mocks.approveSettlement,
  returnSettlement: mocks.returnSettlement,
  processSettlementPayment: mocks.processSettlementPayment,
  retrySettlementPayment: mocks.retrySettlementPayment,
  reverseSettlement: mocks.reverseSettlement,
}));

vi.mock("./nest-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./nest-fetch")>()),
  isCompanyApiSession: () => mocks.api,
}));

import { BACKEND_SESSION_EVENT } from "./backend-session";
import { NestApiError } from "./nest-fetch";
import {
  approvePremiumRuleForActivation,
  changeSettlementStatus,
  processPayment,
  readWorkflow,
  savePremiumRule,
  saveSettlement,
  syncPremiumRulesFromServer,
  syncSettlementsFromServer,
} from "./staff-workflow-store";

const STORE_KEY = "accisure.staffWorkflow.v1";

const input = {
  name: "Private comprehensive",
  productType: "Motor",
  coverageType: "Comprehensive",
  vehicleCategory: "Private",
  vehicleUsage: "",
  effectiveDate: "2027-01-01",
  effectiveEndDate: "",
  baseRate: "3.5",
  rateType: "Percentage" as const,
  deductible: "5,000",
  deductibleType: "Fixed amount" as const,
  riskLoading: "",
  discountConditions: "",
  minimumPremium: "",
  maximumPremium: "",
  description: "",
};

const serverRule: PremiumRule = {
  ...input,
  id: "rule-1",
  insurerId: "company-a",
  version: "1",
  status: "Pending Approval",
  approvedBy: "",
  approvedAt: "",
  createdAt: "2026-12-14T08:00:00.000Z",
  updatedAt: "2026-12-14T08:00:00.000Z",
  createdBy: "underwriter-1",
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.api = false;
  window.dispatchEvent(new Event(BACKEND_SESSION_EVENT));
});

test("keeps premium rules in browser storage without a company API session", async () => {
  const saved = await savePremiumRule("underwriter-1", input);

  expect(saved.ok).toBe(true);
  expect(readWorkflow().premiumRules).toHaveLength(1);
  expect(mocks.createPremiumRule).not.toHaveBeenCalled();
});

test("shows only server rules in a company API session and never stores them", async () => {
  await savePremiumRule("underwriter-1", input);
  mocks.api = true;
  mocks.listPremiumRules.mockResolvedValue([serverRule]);

  await expect(syncPremiumRulesFromServer()).resolves.toEqual({ ok: true });

  expect(readWorkflow().premiumRules).toEqual([serverRule]);
  expect(readWorkflow()).toBe(readWorkflow());
  const stored = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}");
  expect(stored.premiumRules.map((rule: PremiumRule) => rule.id)).not.toContain(
    "rule-1"
  );
});

test("validates a new rule locally before creating it on the server", async () => {
  mocks.api = true;
  mocks.createPremiumRule.mockResolvedValue(serverRule);
  mocks.listPremiumRules.mockResolvedValue([serverRule]);

  await expect(
    savePremiumRule("underwriter-1", { ...input, baseRate: "" })
  ).resolves.toEqual({ ok: false, error: "Base rate is required." });
  expect(mocks.createPremiumRule).not.toHaveBeenCalled();

  await expect(savePremiumRule("underwriter-1", input)).resolves.toEqual({
    ok: true,
    id: "rule-1",
  });
  expect(mocks.createPremiumRule).toHaveBeenCalledWith(input);
  expect(readWorkflow().premiumRules).toEqual([serverRule]);
  expect(window.localStorage.getItem(STORE_KEY)).toBeNull();
});

test("returns the server's reason when an approval is refused", async () => {
  mocks.api = true;
  mocks.approvePremiumRule.mockRejectedValue(
    new NestApiError({
      code: "AUTH_FORBIDDEN_PERMISSION",
      message: "Missing permission: premium-rule:approve",
      status: 403,
    })
  );

  await expect(
    approvePremiumRuleForActivation("rule-1", "manager-1", ["Management"])
  ).resolves.toEqual({
    ok: false,
    error: "Missing permission: premium-rule:approve",
  });
});

test("drops server rules when the signed-in user changes", async () => {
  mocks.api = true;
  mocks.listPremiumRules.mockResolvedValue([serverRule]);
  await syncPremiumRulesFromServer();

  window.dispatchEvent(new Event(BACKEND_SESSION_EVENT));

  expect(readWorkflow().premiumRules).toEqual([]);
});

const settlementInput = {
  claimId: "CLM-001",
  kind: "Cash in lieu" as const,
  amount: "1000",
  breakdown: "Bumper",
  payee: "Abebe",
};

const serverSettlement: Settlement = {
  id: "s-1",
  insurerId: "company-a",
  claimId: "CLM-001",
  kind: "Cash in lieu",
  amount: "1000.00 ETB",
  breakdown: "Bumper",
  preparedBy: "officer-1",
  payee: "Abebe",
  status: "Draft",
  paymentMethod: "",
  paymentReference: "",
  paymentProcessedAt: "",
  paymentAuthorizedBy: "",
  lastPaymentAttemptAt: "",
  createdAt: "2026-12-15T08:00:00.000Z",
  updatedAt: "2026-12-15T08:00:00.000Z",
};

test("keeps settlements in browser storage without a company API session", async () => {
  const saved = await saveSettlement("officer-1", settlementInput);

  expect(saved.ok).toBe(true);
  expect(readWorkflow().settlements).toHaveLength(1);
  expect(mocks.createSettlement).not.toHaveBeenCalled();
});

test("shows only server settlements in a company API session and never stores them", async () => {
  await saveSettlement("officer-1", settlementInput);
  mocks.api = true;
  mocks.listSettlements.mockResolvedValue([serverSettlement]);

  await expect(syncSettlementsFromServer()).resolves.toEqual({ ok: true });

  expect(readWorkflow().settlements).toEqual([serverSettlement]);
  const stored = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}");
  expect(stored.settlements.map((row: Settlement) => row.id)).not.toContain("s-1");
});

test("creates, submits and processes a settlement on the server", async () => {
  mocks.api = true;
  mocks.createSettlement.mockResolvedValue(serverSettlement);
  mocks.listSettlements.mockResolvedValue([serverSettlement]);
  mocks.submitSettlement.mockResolvedValue({ ...serverSettlement, status: "Submitted" });
  mocks.processSettlementPayment.mockResolvedValue({
    ...serverSettlement,
    status: "Paid",
  });

  await expect(saveSettlement("officer-1", settlementInput)).resolves.toEqual({
    ok: true,
    id: "s-1",
  });
  expect(mocks.createSettlement).toHaveBeenCalledWith(settlementInput);

  await expect(
    changeSettlementStatus("s-1", "Submitted", "officer-1")
  ).resolves.toEqual({ ok: true, id: "s-1" });
  expect(mocks.submitSettlement).toHaveBeenCalledWith("s-1", undefined);

  await expect(processPayment("s-1", "payer-1", "Paid")).resolves.toEqual({
    ok: true,
    id: "s-1",
  });
  expect(mocks.processSettlementPayment).toHaveBeenCalledWith("s-1");
});

test("requires a reason to return or reverse a server settlement", async () => {
  mocks.api = true;

  await expect(
    changeSettlementStatus("s-1", "Returned", "approver-1")
  ).resolves.toEqual({
    ok: false,
    error: "Give a reason before returning this settlement.",
  });
  expect(mocks.returnSettlement).not.toHaveBeenCalled();

  mocks.returnSettlement.mockResolvedValue(serverSettlement);
  mocks.listSettlements.mockResolvedValue([serverSettlement]);
  await expect(
    changeSettlementStatus("s-1", "Returned", "approver-1", "Invoice mismatch")
  ).resolves.toEqual({ ok: true, id: "s-1" });
  expect(mocks.returnSettlement).toHaveBeenCalledWith("s-1", "Invoice mismatch");
});
