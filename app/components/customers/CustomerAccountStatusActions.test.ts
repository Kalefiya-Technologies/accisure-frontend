// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import type { CustomerAccountStatus } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  canManageStatus: true,
  setCustomerAccountStatus: vi.fn(),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: {
      id: "staff-1",
      firstName: "Amina",
      lastName: "Tesfaye",
    },
    effectivePermissions: mocks.canManageStatus
      ? ["customer:view", "customer:manage-status"]
      : ["customer:view"],
    hasPermission: (permission: string) =>
      permission === "customer:manage-status" && mocks.canManageStatus,
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    setCustomerAccountStatus: mocks.setCustomerAccountStatus,
  }),
}));

import { CustomerAccountStatusActions } from "./CustomerAccountStatusActions";

function findButton(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label
  );
  expect(button, `Expected a "${label}" button`).toBeDefined();
  return button!;
}

async function renderActions(accountStatus: CustomerAccountStatus = "Active") {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => {
    root.render(
      createElement(CustomerAccountStatusActions, {
        customerId: "customer-1",
        accountStatus,
      })
    );
  });
  return { container, root };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canManageStatus = true;
  mocks.setCustomerAccountStatus.mockReturnValue({
    ok: true,
    id: "customer-1",
  });
});

test("hides status actions without customer:manage-status", async () => {
  mocks.canManageStatus = false;
  const { container, root } = await renderActions();
  try {
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toBe("");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("offers other statuses and confirms before calling setCustomerAccountStatus", async () => {
  const { container, root } = await renderActions("Active");
  try {
    expect(container.textContent).toContain("Set Inactive");
    expect(container.textContent).toContain("Set Suspended");
    expect(container.textContent).not.toContain("Set Active");

    await act(async () => findButton(container, "Set Suspended").click());
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Suspend this customer account?"
    );
    expect(mocks.setCustomerAccountStatus).not.toHaveBeenCalled();

    await act(async () => findButton(container, "Suspend account").click());
    expect(mocks.setCustomerAccountStatus).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:manage-status"],
      },
      "customer-1",
      "Suspended"
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("can set Inactive through the confirm dialog", async () => {
  const { container, root } = await renderActions("Suspended");
  try {
    await act(async () => findButton(container, "Set Inactive").click());
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Set account to Inactive?"
    );

    await act(async () => findButton(container, "Confirm Inactive").click());
    expect(mocks.setCustomerAccountStatus).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:manage-status"],
      },
      "customer-1",
      "Inactive"
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("does not expose hard-delete controls", async () => {
  const { container, root } = await renderActions("Inactive");
  try {
    const labels = Array.from(container.querySelectorAll("button")).map(
      (button) => button.textContent?.trim() ?? ""
    );
    expect(labels.some((label) => /delete/i.test(label))).toBe(false);
    expect(container.textContent).not.toMatch(/delete/i);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
