// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";

const mocks = vi.hoisted(() => ({
  canVerify: true,
  canManageStatus: false,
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
    effectivePermissions: [
      "customer:view",
      "customer:verify",
      ...(mocks.canManageStatus ? ["customer:manage-status"] : []),
    ],
    hasPermission: (permission: string) => {
      if (permission === "customer:verify") return mocks.canVerify;
      if (permission === "customer:manage-status") return mocks.canManageStatus;
      return false;
    },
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

function findButton(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label
  );
  expect(button, `Expected a "${label}" button`).toBeDefined();
  return button!;
}

async function enterDecisionNote(
  container: HTMLElement,
  value: string
) {
  const textarea = container.querySelector("textarea");
  expect(textarea).not.toBeNull();
  await act(async () => {
    const valueSetter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value"
    )?.set;
    valueSetter?.call(textarea, value);
    textarea?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canVerify = true;
  mocks.canManageStatus = false;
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

test("approves with a note after confirmation", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });
    await enterDecisionNote(container, "Identity evidence confirmed");
    await act(async () => findButton(container, "Approve").click());

    expect(container.textContent).toContain("Approve customer verification?");
    expect(mocks.decideCustomerVerification).not.toHaveBeenCalled();

    await act(async () => findButton(container, "Approve customer").click());

    expect(mocks.decideCustomerVerification).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:verify"],
      },
      "customer-demo-001",
      "Approve",
      "Identity evidence confirmed"
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("submits an unverified customer for review", async () => {
  mocks.state!.customers[0].verificationStatus = "Unverified";
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });
    await act(async () => findButton(container, "Submit for review").click());

    expect(mocks.submitCustomerForReview).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:verify"],
      },
      "customer-demo-001"
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("offers to suspend a rejected customer and suspends when confirmed", async () => {
  mocks.canManageStatus = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });
    await enterDecisionNote(container, "Identification could not be verified");
    await act(async () => findButton(container, "Reject").click());
    await act(async () => findButton(container, "Reject customer").click());

    expect(mocks.decideCustomerVerification).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "customer-demo-001",
      "Reject",
      "Identification could not be verified"
    );
    expect(container.textContent).toContain("Suspend this customer account?");
    expect(mocks.setCustomerAccountStatus).not.toHaveBeenCalled();

    await act(async () => findButton(container, "Suspend account").click());

    expect(mocks.setCustomerAccountStatus).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      "customer-demo-001",
      "Suspended"
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("renders related documents and verification history", async () => {
  mocks.state!.documents.push({
    id: "document-1",
    customerId: "customer-demo-001",
    fileName: "government-id.pdf",
    fileType: "application/pdf",
    sizeBytes: 2048,
    purpose: "Identity verification",
    storageRef: "documents/government-id.pdf",
    uploadedBy: "staff-1",
    uploadedAt: "2026-12-01T10:00:00.000Z",
  });
  mocks.state!.verificationHistory.push({
    id: "history-1",
    customerId: "customer-demo-001",
    decision: "Request more info",
    note: "Please provide a clearer identity document.",
    staffAccountId: "staff-1",
    staffName: "Amina Tesfaye",
    createdAt: "2026-12-02T10:00:00.000Z",
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(createElement(CustomerVerificationContent));
    });

    expect(container.textContent).toContain("government-id.pdf");
    expect(container.textContent).toContain("Identity verification");
    expect(container.textContent).toContain(
      "Please provide a clearer identity document."
    );
    expect(container.textContent).toContain("Amina Tesfaye");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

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
