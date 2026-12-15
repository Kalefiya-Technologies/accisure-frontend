// @vitest-environment jsdom

import { beforeEach, expect, test, vi } from "vitest";
import type { PremiumRule } from "./staff-workflow-core";

const mocks = vi.hoisted(() => ({
  api: false,
  listPremiumRules: vi.fn(),
  createPremiumRule: vi.fn(),
  submitPremiumRule: vi.fn(),
  approvePremiumRule: vi.fn(),
  returnPremiumRule: vi.fn(),
}));

vi.mock("./crm-api", () => ({
  listPremiumRules: mocks.listPremiumRules,
  createPremiumRule: mocks.createPremiumRule,
  submitPremiumRule: mocks.submitPremiumRule,
  approvePremiumRule: mocks.approvePremiumRule,
  returnPremiumRule: mocks.returnPremiumRule,
}));

vi.mock("./nest-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./nest-fetch")>()),
  isCompanyApiSession: () => mocks.api,
}));

import { BACKEND_SESSION_EVENT } from "./backend-session";
import { NestApiError } from "./nest-fetch";
import {
  approvePremiumRuleForActivation,
  readWorkflow,
  savePremiumRule,
  syncPremiumRulesFromServer,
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
