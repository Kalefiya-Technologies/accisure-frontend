// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { Claim, ClaimCurrency, InsuranceOpsState } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  claimId: "claim-1",
  state: undefined as InsuranceOpsState | undefined,
  recordClaimDecision: vi.fn(
    (
      _claimId: string,
      _actor: unknown,
      _input: {
        action: string;
        note: string;
        approvedAmount?: number;
        currency?: ClaimCurrency;
        reasonCode?: string;
      }
    ) => ({ ok: true as const })
  ),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: mocks.claimId }),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/app/components/claims/ClaimDetailShell", () => ({
  ClaimDetailShell: ({ children }: { children: ReactNode }) =>
    createElement("main", null, children),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: {
      id: "staff-1",
      firstName: "Amina",
      lastName: "Tesfaye",
    },
    effectivePermissions: ["claim:approve"],
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
    recordClaimDecision: mocks.recordClaimDecision,
  }),
}));

vi.mock("@/app/components/ui", async () => {
  const actual = await vi.importActual<typeof import("@/app/components/ui")>(
    "@/app/components/ui"
  );
  return {
    ...actual,
    useToast: () => ({ showToast: vi.fn() }),
  };
});

import { ClaimDecisionPageContent } from "./page";

function claim(currency?: ClaimCurrency, snapshotCurrency?: ClaimCurrency): Claim {
  return {
    id: "claim-1",
    referenceNumber: "CLM-2026-001",
    accidentId: "accident-1",
    customerId: "customer-1",
    vehicleId: "vehicle-1",
    policyId: "policy-1",
    accidentDate: "2026-11-20",
    submittedAt: "2026-11-22",
    description: "Rear bumper damage claim after reviewed accident.",
    damageType: "Rear-End Collision",
    requestedCompensation: currency ? 100 : undefined,
    currency,
    coverageSnapshot: {
      policyNumber: "POL-ACC-1001",
      productType: "Comprehensive",
      startDate: "2026-08-01",
      endDate: "2027-07-31",
      sumInsured: 32000,
      deductible: 500,
      coverageDetails: "Comprehensive motor cover",
      currency: snapshotCurrency,
    },
    attachments: [],
    status: "Submitted",
    decisions: [],
    createdBy: "staff-1",
    updatedBy: "staff-1",
    createdAt: "2026-11-22T00:00:00.000Z",
    updatedAt: "2026-11-22T00:00:00.000Z",
  };
}

function field(container: HTMLElement, labelText: string) {
  const label = Array.from(container.querySelectorAll("label")).find((entry) =>
    entry.textContent?.includes(labelText)
  );
  const fieldId = label?.getAttribute("for");
  const control = Array.from(
    container.querySelectorAll("input, textarea, select")
  ).find((entry) => entry.id === fieldId) as
    | HTMLInputElement
    | HTMLTextAreaElement
    | undefined;
  expect(control).toBeTruthy();
  return control!;
}

function setField(container: HTMLElement, labelText: string, value: string) {
  const target = field(container, labelText);
  const prototype =
    target instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(target, value);
  target.dispatchEvent(new Event("input", { bubbles: true }));
  target.dispatchEvent(new Event("change", { bubbles: true }));
}

async function clickButton(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (entry) => entry.textContent === label
  );
  expect(button).toBeTruthy();
  await act(async () => {
    button!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

async function renderDecision(nextClaim: Claim) {
  mocks.state = { ...createInsuranceOpsSeed(), claims: [nextClaim] };
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => {
    root.render(createElement(ClaimDecisionPageContent));
  });
  return { container, root };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claimId = "claim-1";
});

test("passes the claim currency when the coverage snapshot has none", async () => {
  const { container, root } = await renderDecision(claim("ETB"));
  try {
    expect(field(container, "Currency").value).toBe("ETB");
    await act(async () => {
      setField(container, "Approved amount", "1000");
      setField(container, "Note", "Coverage applies.");
    });
    await clickButton(container, "Approve");
    expect(mocks.recordClaimDecision.mock.calls[0][2]).toMatchObject({
      action: "decision_approved",
      approvedAmount: 1000,
      currency: "ETB",
    });
  } finally {
    await act(async () => root.unmount());
  }
});

test("passes the snapshot currency ahead of the claim currency", async () => {
  const { container, root } = await renderDecision(claim("ETB", "USD"));
  try {
    expect(field(container, "Currency").value).toBe("USD");
    await act(async () => {
      setField(container, "Approved amount", "500");
      setField(container, "Note", "Partial cover.");
    });
    await clickButton(container, "Partially approve");
    expect(mocks.recordClaimDecision.mock.calls[0][2]).toMatchObject({
      action: "decision_partially_approved",
      approvedAmount: 500,
      currency: "USD",
    });
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows ETB when currency is missing and does not send that fallback", async () => {
  const { container, root } = await renderDecision(claim());
  try {
    expect(field(container, "Currency").value).toBe("ETB");
    await act(async () => {
      setField(container, "Approved amount", "1000");
      setField(container, "Note", "Coverage applies.");
    });
    await clickButton(container, "Approve");
    const approved = mocks.recordClaimDecision.mock.calls[0][2];
    expect(approved.action).toBe("decision_approved");
    expect(approved.approvedAmount).toBe(1000);
    expect(approved.currency).toBeUndefined();

    mocks.recordClaimDecision.mockClear();
    await clickButton(container, "Partially approve");
    expect(mocks.recordClaimDecision.mock.calls[0][2].currency).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
  }
});
