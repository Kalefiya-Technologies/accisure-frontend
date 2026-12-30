// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import {
  cancelPremium,
  recordPremiumPayment,
  waivePremium,
} from "@/app/lib/insurance-ops-core";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type {
  InsuranceOpsState,
  OpsActor,
  OpsActionResult,
} from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  premiumId: "premium-demo-001",
  permissions: [
    "premium:view",
    "premium:record-payment",
    "premium:waive",
    "premium:cancel",
  ] as string[],
  state: undefined as InsuranceOpsState | undefined,
  recordPremiumPayment: vi.fn(),
  waivePremium: vi.fn(),
  cancelPremium: vi.fn(),
  push: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: mocks.premiumId }),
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
    recordPremiumPayment: mocks.recordPremiumPayment,
    waivePremium: mocks.waivePremium,
    cancelPremium: mocks.cancelPremium,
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

import { PremiumDetailContent } from "./page";

function actorFromMock(): OpsActor {
  return {
    accountId: "staff-1",
    name: "Amina Tesfaye",
    permissions: mocks.permissions,
  };
}

function wireDomainMutations() {
  mocks.recordPremiumPayment.mockImplementation(
    (
      actor: OpsActor,
      premiumId: string,
      input: { amount: number; paidDate: string; paymentReference: string }
    ): OpsActionResult => {
      const mutation = recordPremiumPayment(
        mocks.state!,
        actor,
        premiumId,
        input
      );
      if (mutation.result.ok) {
        mocks.state = mutation.state;
      }
      return mutation.result;
    }
  );
  mocks.waivePremium.mockImplementation(
    (actor: OpsActor, premiumId: string): OpsActionResult => {
      const mutation = waivePremium(mocks.state!, actor, premiumId);
      if (mutation.result.ok) {
        mocks.state = mutation.state;
      }
      return mutation.result;
    }
  );
  mocks.cancelPremium.mockImplementation(
    (actor: OpsActor, premiumId: string): OpsActionResult => {
      const mutation = cancelPremium(mocks.state!, actor, premiumId);
      if (mutation.result.ok) {
        mocks.state = mutation.state;
      }
      return mutation.result;
    }
  );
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

async function submitPaymentForm(container: HTMLElement) {
  const paymentForm = Array.from(container.querySelectorAll("form")).find(
    (form) => form.textContent?.includes("Record Payment")
  );
  expect(paymentForm).toBeTruthy();
  await act(async () => {
    paymentForm?.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true })
    );
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.premiumId = "premium-demo-001";
  mocks.permissions = [
    "premium:view",
    "premium:record-payment",
    "premium:waive",
    "premium:cancel",
  ];
  mocks.state = createInsuranceOpsSeed();
  wireDomainMutations();
});

test("records a partial payment and keeps the invoice open", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    expect(container.textContent).toContain("Balance remaining");
    expect(container.textContent).toContain("USD 480");

    await act(async () => {
      setFieldByLabel(container, "Amount", "180");
      setFieldByLabel(container, "Payment reference", "RCPT-PARTIAL");
    });
    await submitPaymentForm(container);

    expect(mocks.recordPremiumPayment).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "premium-demo-001",
      expect.objectContaining({
        amount: 180,
        paymentReference: "RCPT-PARTIAL",
      })
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "success", title: "Payment recorded" })
    );
    expect(mocks.state?.premiums[0].status).toBe("Due");
    expect(mocks.state?.paymentTransactions).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
  }
});

test("records a full payment and marks the invoice Paid", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    await act(async () => {
      setFieldByLabel(container, "Amount", "480");
      setFieldByLabel(container, "Payment reference", "RCPT-FULL");
    });
    await submitPaymentForm(container);

    expect(mocks.recordPremiumPayment).toHaveBeenCalled();
    expect(mocks.state?.premiums[0]).toMatchObject({
      status: "Paid",
      paidDate: expect.any(String),
    });
    expect(mocks.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "success", title: "Payment recorded" })
    );
  } finally {
    await act(async () => root.unmount());
  }
});

test("surfaces the core overpayment error without recording", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    await act(async () => {
      setFieldByLabel(container, "Amount", "500");
      setFieldByLabel(container, "Payment reference", "RCPT-OVER");
    });
    await submitPaymentForm(container);

    expect(mocks.recordPremiumPayment).toHaveBeenCalled();
    expect(container.textContent).toContain("Payment not recorded");
    expect(container.textContent).toContain(
      "Payment exceeds remaining balance"
    );
    expect(mocks.state?.paymentTransactions).toHaveLength(0);
    expect(mocks.showToast).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
  }
});

test("waive and cancel controls open confirmation dialogs", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    const waiveButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Waive Invoice")
    );
    const cancelButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Cancel Invoice")
    );
    expect(waiveButton).toBeTruthy();
    expect(cancelButton).toBeTruthy();

    await act(async () => {
      waiveButton?.click();
    });
    expect(container.textContent).toContain("Waive this invoice?");
    expect(container.textContent).toContain("premium:waive");

    const confirmWaive = Array.from(container.querySelectorAll("button")).find(
      (button) =>
        button.textContent?.trim() === "Waive Invoice" &&
        button !== waiveButton
    );
    expect(confirmWaive).toBeTruthy();
    await act(async () => {
      confirmWaive?.click();
    });
    expect(mocks.waivePremium).toHaveBeenCalledWith(
      actorFromMock(),
      "premium-demo-001"
    );
    expect(mocks.state?.premiums[0].status).toBe("Waived");

    mocks.state = createInsuranceOpsSeed();
    wireDomainMutations();
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    const cancelAgain = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Cancel Invoice")
    );
    await act(async () => {
      cancelAgain?.click();
    });
    expect(container.textContent).toContain("Cancel this invoice?");
    expect(container.textContent).toContain("premium:cancel");

    const confirmCancel = Array.from(
      container.querySelectorAll("button")
    ).find(
      (button) =>
        button.textContent?.trim() === "Cancel Invoice" &&
        button !== cancelAgain
    );
    expect(confirmCancel).toBeTruthy();
    await act(async () => {
      confirmCancel?.click();
    });
    expect(mocks.cancelPremium).toHaveBeenCalledWith(
      actorFromMock(),
      "premium-demo-001"
    );
    expect(mocks.state?.premiums[0].status).toBe("Cancelled");
  } finally {
    await act(async () => root.unmount());
  }
});

test("waive and cancel are hidden without permissions", async () => {
  mocks.permissions = ["premium:view", "premium:record-payment"];

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(PremiumDetailContent));
    });

    const waiveButtons = Array.from(container.querySelectorAll("button")).filter(
      (button) => button.textContent?.includes("Waive Invoice")
    );
    const cancelButtons = Array.from(
      container.querySelectorAll("button")
    ).filter((button) => button.textContent?.includes("Cancel Invoice"));
    expect(waiveButtons).toHaveLength(0);
    expect(cancelButtons).toHaveLength(0);
    expect(container.textContent).toContain("Record payment");
  } finally {
    await act(async () => root.unmount());
  }
});
