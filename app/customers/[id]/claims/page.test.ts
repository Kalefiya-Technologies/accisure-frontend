// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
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

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
  }),
}));

import { CustomerClaimsContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.state = createInsuranceOpsSeed();
});

test("renders seeded claim refs for the customer", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerClaimsContent));
    });

    expect(container.textContent).toContain("Claims");
    expect(container.textContent).toContain("claim-demo-001");
    expect(container.textContent).toContain(
      "Rear bumper collision assessment"
    );
    expect(container.textContent).toContain("Under review");
    expect(container.textContent).not.toContain("No claims recorded");
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows empty state when customer has no claim refs", async () => {
  mocks.customerId = "customer-demo-002";

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerClaimsContent));
    });

    expect(container.textContent).toContain("No claims recorded");
    expect(container.textContent).not.toContain("claim-demo-001");
  } finally {
    await act(async () => root.unmount());
  }
});
