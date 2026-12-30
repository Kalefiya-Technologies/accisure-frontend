// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";
import { ACTIVE_POLICY_TRANSFER_ERROR } from "@/app/vehicles/vehicle-list-core";

const mocks = vi.hoisted(() => ({
  customerId: "customer-demo-001",
  vehicleId: "vehicle-demo-001",
  state: undefined as InsuranceOpsState | undefined,
  transferVehicle: vi.fn(),
  push: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({
    id: mocks.customerId,
    vehicleId: mocks.vehicleId,
  }),
  useRouter: () => ({ push: mocks.push }),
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
    effectivePermissions: ["vehicle:edit", "vehicle:create", "vehicle:view"],
    hasPermission: (permission: string) =>
      ["vehicle:edit", "vehicle:create", "vehicle:view"].includes(permission),
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
    isHydrated: true,
    transferVehicle: mocks.transferVehicle,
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

import { TransferVehicleContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.customerId = "customer-demo-001";
  mocks.vehicleId = "vehicle-demo-001";
  mocks.state = createInsuranceOpsSeed();
  mocks.transferVehicle.mockReturnValue({
    ok: false,
    error: ACTIVE_POLICY_TRANSFER_ERROR,
  });
});

test("shows cancel-policies banner when source ownership has Active policies", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(TransferVehicleContent));
    });

    expect(container.textContent).toContain(
      "Cancel active policies before transfer"
    );
    expect(container.textContent).toContain(
      "Cancel those policies first"
    );

    const continueButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Continue to confirmation")
    );
    expect(continueButton).toBeDefined();
    expect(continueButton?.disabled).toBe(true);
  } finally {
    await act(async () => root.unmount());
  }
});

test("redirects to the destination customer vehicles tab after successful transfer", async () => {
  mocks.state = {
    ...createInsuranceOpsSeed(),
    policies: createInsuranceOpsSeed().policies.map((policy) =>
      policy.vehicleId === "vehicle-demo-001"
        ? { ...policy, status: "Cancelled" as const }
        : policy
    ),
  };
  mocks.transferVehicle.mockReturnValue({
    ok: true,
    id: "vehicle-new-ownership",
    ids: ["vehicle-demo-001", "vehicle-new-ownership"],
  });

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(TransferVehicleContent));
    });

    expect(container.textContent).not.toContain(
      "Cancel active policies before transfer"
    );

    const select = container.querySelector("select");
    expect(select).not.toBeNull();
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value"
      )?.set;
      valueSetter?.call(select, "customer-demo-002");
      select?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();

    const confirmButton = Array.from(
      dialog!.querySelectorAll("button")
    ).find((button) => button.textContent?.includes("Transfer ownership"));
    expect(confirmButton).toBeDefined();

    await act(async () => confirmButton?.click());

    expect(mocks.transferVehicle).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "vehicle-demo-001",
      expect.objectContaining({ toCustomerId: "customer-demo-002" })
    );
    expect(mocks.push).toHaveBeenCalledWith(
      "/customers/customer-demo-002/vehicles"
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "success" })
    );
  } finally {
    await act(async () => root.unmount());
  }
});

test("shows active-policy banner when transfer mutation returns the gate error", async () => {
  mocks.state = {
    ...createInsuranceOpsSeed(),
    policies: createInsuranceOpsSeed().policies.map((policy) =>
      policy.vehicleId === "vehicle-demo-001"
        ? { ...policy, status: "Cancelled" as const }
        : policy
    ),
  };
  mocks.transferVehicle.mockReturnValue({
    ok: false,
    error: ACTIVE_POLICY_TRANSFER_ERROR,
  });

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(TransferVehicleContent));
    });

    const select = container.querySelector("select");
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value"
      )?.set;
      valueSetter?.call(select, "customer-demo-002");
      select?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    const confirmButton = Array.from(
      container.querySelectorAll("button")
    ).find((button) => button.textContent?.includes("Transfer ownership"));
    await act(async () => confirmButton?.click());

    expect(container.textContent).toContain(
      "Cancel active policies before transfer"
    );
  } finally {
    await act(async () => root.unmount());
  }
});
