// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  customerId: "customer-demo-001",
  state: undefined as InsuranceOpsState | undefined,
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: mocks.customerId }),
}));

vi.mock("@/app/components/customers/CustomerDetailShell", () => ({
  CustomerDetailShell: ({ children }: { children: ReactNode }) =>
    createElement("main", null, children),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({ currentUser: undefined }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
  }),
}));

import { CustomerAccidentsContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.state = createInsuranceOpsSeed();
});

test("shows empty state when customer has no accidents", async () => {
  mocks.state = { ...createInsuranceOpsSeed(), accidents: [] };
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerAccidentsContent));
    });

    expect(container.textContent).toContain("Accidents");
    expect(container.textContent).toContain("No accidents recorded");
  } finally {
    await act(async () => root.unmount());
  }
});

test("renders accident rows for the customer only", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerAccidentsContent));
    });

    expect(container.textContent).toContain("ACC-2026-001");
    expect(container.textContent).not.toContain("ACC-2026-002");
    expect(container.textContent).not.toContain("No accidents recorded");
  } finally {
    await act(async () => root.unmount());
  }
});
