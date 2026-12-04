// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";

const mocks = vi.hoisted(() => ({
  canVerify: true,
  state: undefined as ReturnType<typeof createInsuranceOpsSeed> | undefined,
  submitCustomerForReview: vi.fn(),
  decideCustomerVerification: vi.fn(),
  setCustomerAccountStatus: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "customer-demo-001" }),
}));

vi.mock("@/app/components/customers/CustomerDetailShell", () => ({
  CustomerDetailShell: ({ children }: { children: ReactNode }) =>
    createElement("main", null, children),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: {
      id: "staff-1",
      firstName: "Amina",
      lastName: "Tesfaye",
    },
    effectivePermissions: ["customer:view", "customer:verify"],
    hasPermission: (permission: string) =>
      permission === "customer:verify" ? mocks.canVerify : false,
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: mocks.state,
    submitCustomerForReview: mocks.submitCustomerForReview,
    decideCustomerVerification: mocks.decideCustomerVerification,
    setCustomerAccountStatus: mocks.setCustomerAccountStatus,
  }),
}));

import { CustomerVerificationContent } from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canVerify = true;
  mocks.state = createInsuranceOpsSeed();
  mocks.state.customers[0].verificationStatus = "Pending review";
  mocks.decideCustomerVerification.mockReturnValue({
    ok: true,
    id: "customer-demo-001",
  });
  mocks.submitCustomerForReview.mockReturnValue({
    ok: true,
    id: "customer-demo-001",
  });
  mocks.setCustomerAccountStatus.mockReturnValue({
    ok: true,
    id: "customer-demo-001",
  });
});

test.each(["Approve", "Reject", "Request more info"])(
  "requires a note before opening the %s confirmation",
  async (decision) => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });

    const decisionButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === decision
    );
    await act(async () => decisionButton?.click());

    expect(container.textContent).toContain("A decision note is required.");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(mocks.decideCustomerVerification).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
  }
);

test("gates verification actions with customer:verify", async () => {
  mocks.canVerify = false;
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });

    expect(container.textContent).toContain(
      "You do not have permission to verify customers."
    );
    expect(
      Array.from(container.querySelectorAll("button")).some((button) =>
        /Approve|Reject|Request more info|Submit for review/.test(
          button.textContent ?? ""
        )
      )
    ).toBe(false);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
