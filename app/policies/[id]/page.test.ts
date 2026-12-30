// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState, Policy } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  policyId: "policy-draft-001",
  permissions: [
    "policy:view",
    "policy:edit",
    "policy:activate",
    "policy:cancel",
  ] as string[],
  state: undefined as InsuranceOpsState | undefined,
  activatePolicy: vi.fn(),
  renewPolicy: vi.fn(),
  cancelPolicy: vi.fn(),
  push: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: mocks.policyId }),
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children?: ReactNode; href: string }) =>
    createElement("a", props, children),
}));

vi.mock("@/app/components/auth/RoleGuard", () => ({
  RoleGuard: ({ children }: { children: ReactNode }) =>
    createElement("div", null, children),
}));

vi.mock("@/app/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) =>
    createElement("div", null, children),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: {
      id: "staff-1",
      firstName: "Amina",
      lastName: "Tesfaye",
    },
    effectivePermissions: mocks.permissions,
    hasPermission: (permission: string) =>
      mocks.permissions.includes(permission),
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
    isHydrated: true,
    activatePolicy: mocks.activatePolicy,
    renewPolicy: mocks.renewPolicy,
    cancelPolicy: mocks.cancelPolicy,
  }),
}));

vi.mock("@/app/components/ui", async () => {
  const actual = await vi.importActual<typeof import("@/app/components/ui")>(
    "@/app/components/ui"
  );
  return {
    ...actual,
    useToast: () => ({ showToast: mocks.showToast }),
  };
});

import { PolicyDetailContent } from "./page";

function draftPolicyState(): InsuranceOpsState {
  const seed = createInsuranceOpsSeed();
  const draft: Policy = {
    id: "policy-draft-001",
    policyNumber: "POL-DRAFT-1001",
    customerId: "customer-demo-001",
    vehicleId: "vehicle-demo-001",
    insuranceCompanyId: "insurer-demo-001",
    productType: "Comprehensive",
    coverageDetails: "Draft cover",
    sumInsured: 20000,
    deductible: 400,
    startDate: "2026-12-01",
    endDate: "2027-11-30",
    status: "Draft",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  return {
    ...seed,
    policies: [...seed.policies, draft],
  };
}

function setFieldByLabel(
  container: HTMLElement,
  labelText: string,
  value: string
) {
  const label = Array.from(container.querySelectorAll("label")).find((entry) =>
    entry.textContent?.includes(labelText)
  );
  const fieldId = label?.getAttribute("for");
  expect(fieldId).toBeTruthy();
  const field = Array.from(
    container.querySelectorAll("input, select")
  ).find((entry) => entry.id === fieldId) as
    | HTMLInputElement
    | HTMLSelectElement
    | undefined;
  expect(field).toBeTruthy();

  const target = field!;
  const prototype =
    target instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter?.call(target, value);
  target.dispatchEvent(new Event("input", { bubbles: true }));
  target.dispatchEvent(new Event("change", { bubbles: true }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.policyId = "policy-draft-001";
  mocks.permissions = [
    "policy:view",
    "policy:edit",
    "policy:activate",
    "policy:cancel",
  ];
  mocks.state = draftPolicyState();
  mocks.activatePolicy.mockReturnValue({
    ok: false,
    error: "Customer must be Verified",
  });
  mocks.cancelPolicy.mockReturnValue({ ok: true, id: "policy-draft-001" });
});

test("activate form surfaces schedule activation errors", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    expect(container.textContent).toContain("Activate with premium schedule");
    expect(container.textContent).toContain("Total premium");
    expect(container.textContent).toContain("Installment count");
    expect(container.textContent).toContain("First due date");
    expect(container.textContent).toContain("Period label");

    await act(async () => {
      setFieldByLabel(container, "Total premium", "1200");
      setFieldByLabel(container, "Installment count", "2");
      setFieldByLabel(container, "Period label", "2026 annual");
    });

    const activateForm = Array.from(container.querySelectorAll("form")).find(
      (form) => form.textContent?.includes("Activate Policy")
    );
    expect(activateForm).toBeTruthy();

    await act(async () => {
      activateForm?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });

    expect(mocks.activatePolicy).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "policy-draft-001",
      expect.objectContaining({
        totalPremium: 1200,
        installmentCount: 2,
        periodLabel: "2026 annual",
      })
    );
    expect(container.textContent).toContain("Activation failed");
    expect(container.textContent).toContain("Customer must be Verified");
  } finally {
    await act(async () => root.unmount());
  }
});

test("cancel control is gated by policy:cancel", async () => {
  mocks.permissions = ["policy:view", "policy:edit", "policy:activate"];

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    const cancelButtons = Array.from(
      container.querySelectorAll("button")
    ).filter((button) => button.textContent?.includes("Cancel Policy"));
    expect(cancelButtons).toHaveLength(0);
  } finally {
    await act(async () => root.unmount());
  }
});

test("cancel control appears with policy:cancel and opens confirmation", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    const cancelButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Cancel Policy")
    );
    expect(cancelButton).toBeTruthy();

    await act(async () => {
      cancelButton?.click();
    });

    expect(container.textContent).toContain("Cancel this policy?");
    expect(container.textContent).toContain("policy:cancel");
  } finally {
    await act(async () => root.unmount());
  }
});

test("hides Renew on a Draft even when the user can create policies", async () => {
  mocks.permissions = ["policy:view", "policy:create"];

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    const renewButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Renew"
    );
    expect(renewButton).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows Renew for an Expired policy when the user can create policies", async () => {
  mocks.policyId = "policy-expired-001";
  mocks.permissions = ["policy:view", "policy:create"];
  const seed = createInsuranceOpsSeed();
  mocks.state = {
    ...seed,
    policies: [
      ...seed.policies,
      {
        id: "policy-expired-001",
        policyNumber: "POL-EXPIRED-1001",
        customerId: "customer-demo-001",
        vehicleId: "vehicle-demo-001",
        insuranceCompanyId: "insurer-demo-001",
        productType: "Comprehensive",
        coverageDetails: "Cover",
        sumInsured: 20000,
        deductible: 400,
        startDate: "2025-01-01",
        endDate: "2025-12-31",
        status: "Expired",
        createdAt: "2025-01-01T10:00:00.000Z",
        updatedAt: "2025-01-01T10:00:00.000Z",
      },
    ],
  };

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    const renewButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Renew"
    );
    expect(renewButton).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
  }
});

test("renews an Active policy and opens the new draft", async () => {
  mocks.policyId = "policy-active-001";
  mocks.permissions = ["policy:view", "policy:create"];
  const seed = createInsuranceOpsSeed();
  mocks.state = {
    ...seed,
    policies: [
      ...seed.policies,
      {
        id: "policy-active-001",
        policyNumber: "POL-ACTIVE-1001",
        customerId: "customer-demo-001",
        vehicleId: "vehicle-demo-001",
        insuranceCompanyId: "insurer-demo-001",
        productType: "Comprehensive",
        coverageDetails: "Cover",
        sumInsured: 20000,
        deductible: 400,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        status: "Active",
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
    ],
  };
  mocks.renewPolicy.mockResolvedValue({ ok: true, id: "policy-renewed-001" });

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PolicyDetailContent));
    });

    const renewButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Renew"
    );
    expect(renewButton).toBeTruthy();

    await act(async () => {
      renewButton?.click();
    });

    expect(mocks.renewPolicy).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "policy-active-001"
    );
    expect(mocks.push).toHaveBeenCalledWith("/policies/policy-renewed-001");
  } finally {
    await act(async () => root.unmount());
  }
});
