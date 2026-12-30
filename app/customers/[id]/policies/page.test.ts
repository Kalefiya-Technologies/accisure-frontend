// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  customerId: "customer-demo-001",
  canView: true,
  canCreate: true,
  canEdit: true,
  state: undefined as InsuranceOpsState | undefined,
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: mocks.customerId }),
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/app/components/customers/CustomerDetailShell", () => ({
  CustomerDetailShell: ({ children }: { children: ReactNode }) =>
    createElement("main", null, children),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    hasPermission: (permission: string) => {
      if (permission === "policy:view") return mocks.canView;
      if (permission === "policy:create") return mocks.canCreate;
      if (permission === "policy:edit") return mocks.canEdit;
      return false;
    },
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
  }),
}));

import { CustomerPoliciesContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.canView = true;
  mocks.canCreate = true;
  mocks.canEdit = true;
  mocks.state = createInsuranceOpsSeed();
});

test("renders the customer policies table for seeded coverage", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerPoliciesContent));
    });

    expect(container.textContent).toContain("POL-ACC-1001");
    expect(container.textContent).toContain("ACC-1042");
    expect(container.textContent).toContain("Create Policy");
    expect(container.textContent).toContain("Effective coverage");
    expect(container.textContent).not.toContain("No policies yet");
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows empty state with create CTA when customer has no policies", async () => {
  mocks.customerId = "customer-demo-002";
  mocks.state = createInsuranceOpsSeed();

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerPoliciesContent));
    });

    expect(container.textContent).toContain("No policies yet");
    const createButtons = Array.from(
      container.querySelectorAll("button")
    ).filter((button) => button.textContent?.includes("Create Policy"));
    expect(createButtons.length).toBeGreaterThan(0);
  } finally {
    await act(async () => root.unmount());
  }
});
