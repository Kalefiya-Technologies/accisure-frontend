// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createClaim } from "@/app/lib/insurance-ops-core";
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

import { CustomerClaimsContent } from "./page";

const staff = {
  accountId: "USR-2001",
  name: "Elena Rostova",
  permissions: [
    "claim:view",
    "claim:create",
    "claim:edit",
    "claim:evaluate",
    "claim:review",
    "claim:approve",
    "claim:assign",
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.state = createInsuranceOpsSeed();
});

test("renders claims created for the customer", async () => {
  const created = createClaim(createInsuranceOpsSeed(), staff, {
    accidentId: "accident-demo-001",
    policyId: "policy-demo-001",
    vehicleId: "vehicle-demo-001",
    submittedAt: "2026-11-22",
    description: "Rear bumper damage claim after reviewed accident.",
    damageType: "Rear-End Collision",
  });
  mocks.state = created.state;

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerClaimsContent));
    });

    expect(container.textContent).toContain("Claims");
    expect(container.textContent).toContain("CLM-2026-001");
    expect(container.textContent).toContain(
      "Rear bumper damage claim after reviewed accident."
    );
    expect(container.textContent).not.toContain("No claims recorded");
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows empty state when customer has no claims", async () => {
  mocks.customerId = "customer-demo-002";

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerClaimsContent));
    });

    expect(container.textContent).toContain("No claims recorded");
    expect(container.textContent).not.toContain("CLM-2026-001");
  } finally {
    await act(async () => root.unmount());
  }
});
