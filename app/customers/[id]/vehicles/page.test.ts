// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  customerId: "customer-demo-002",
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
      if (permission === "vehicle:view") return mocks.canView;
      if (permission === "vehicle:create") return mocks.canCreate;
      if (permission === "vehicle:edit") return mocks.canEdit;
      return false;
    },
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
  }),
}));

import { CustomerVehiclesContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-002";
  mocks.canView = true;
  mocks.canCreate = true;
  mocks.canEdit = true;
  mocks.state = createInsuranceOpsSeed();
});

test("renders the customer vehicles table for seeded ownership", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVehiclesContent));
    });

    expect(container.textContent).toContain("vehicle-demo-002");
    expect(container.textContent).toContain("ACC-2098");
    expect(container.textContent).toContain("Register Vehicle");
    expect(container.textContent).not.toContain("No vehicles registered");
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows empty state with register CTA when customer has no vehicles", async () => {
  mocks.customerId = "customer-demo-001";
  mocks.state = {
    ...createInsuranceOpsSeed(),
    vehicles: [],
  };

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVehiclesContent));
    });

    expect(container.textContent).toContain("No vehicles registered");
    const registerButtons = Array.from(
      container.querySelectorAll("button")
    ).filter((button) => button.textContent?.includes("Register Vehicle"));
    expect(registerButtons.length).toBeGreaterThan(0);
  } finally {
    await act(async () => root.unmount());
  }
});
