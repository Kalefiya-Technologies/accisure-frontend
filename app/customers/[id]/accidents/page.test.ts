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

import { CustomerAccidentsContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.state = createInsuranceOpsSeed();
});

test("shows empty state when customer has no accident refs", async () => {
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

test("renders read-only accident rows for the customer", async () => {
  mocks.state = {
    ...createInsuranceOpsSeed(),
    accidentRefs: [
      {
        id: "accident-demo-001",
        customerId: "customer-demo-001",
        summary: "Side-swipe at junction",
        date: "2026-10-15",
        status: "Closed",
      },
      {
        id: "accident-other",
        customerId: "customer-demo-002",
        summary: "Other customer incident",
        date: "2026-09-01",
        status: "Open",
      },
    ],
  };

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerAccidentsContent));
    });

    expect(container.textContent).toContain("accident-demo-001");
    expect(container.textContent).toContain("Side-swipe at junction");
    expect(container.textContent).toContain("Closed");
    expect(container.textContent).not.toContain("accident-other");
    expect(container.textContent).not.toContain("No accidents recorded");
  } finally {
    await act(async () => root.unmount());
  }
});
