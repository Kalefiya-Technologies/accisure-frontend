// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import type { Customer } from "@/app/lib/insurance-ops-types";

const mocks = vi.hoisted(() => ({
  apiMode: false,
  canEdit: true,
  findVehicleOwnerByEmail: vi.fn(),
  linkPortalAccount: vi.fn(),
  unlinkPortalAccount: vi.fn(),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: {
      id: "staff-1",
      firstName: "Amina",
      lastName: "Tesfaye",
    },
    effectivePermissions: ["customer:view", "customer:edit"],
    hasPermission: (permission: string) =>
      permission === "customer:edit" && mocks.canEdit,
    findVehicleOwnerByEmail: mocks.findVehicleOwnerByEmail,
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    apiMode: mocks.apiMode,
    linkPortalAccount: mocks.linkPortalAccount,
    unlinkPortalAccount: mocks.unlinkPortalAccount,
  }),
}));

import { CustomerPortalLink } from "./CustomerPortalLink";

const customer: Customer = {
  id: "customer-1",
  firstName: "Maya",
  lastName: "Lin",
  email: "owner@accisure.com",
  phone: "+1 555 0100",
  address: "1 Main Street",
  region: "Central",
  city: "Fairview",
  identificationType: "National ID",
  identificationNumber: "NID-100",
  verificationStatus: "Verified",
  accountStatus: "Active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function findButton(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label
  );
  expect(button, `Expected a "${label}" button`).toBeDefined();
  return button!;
}

async function enterEmail(container: HTMLElement, value: string) {
  const input = container.querySelector<HTMLInputElement>('input[type="email"]');
  expect(input).not.toBeNull();
  await act(async () => {
    const tracker = (input as HTMLInputElement & {
      _valueTracker?: { setValue: (next: string) => void };
    })._valueTracker;
    tracker?.setValue("");
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(input, value);
    input!.dispatchEvent(new Event("input", { bubbles: true }));
    input!.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function submitFindForm(container: HTMLElement) {
  const form = container.querySelector("form");
  expect(form).not.toBeNull();
  await act(async () => {
    form!.requestSubmit();
  });
}

async function renderCustomer(linkedAccountId?: string) {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => {
    root.render(
      createElement(CustomerPortalLink, {
        customer: { ...customer, linkedAccountId },
      })
    );
  });
  return { container, root };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.apiMode = false;
  mocks.canEdit = true;
  mocks.findVehicleOwnerByEmail.mockReturnValue({
    id: "USR-1001",
    email: customer.email,
  });
  mocks.linkPortalAccount.mockReturnValue({ ok: true, id: customer.id });
  mocks.unlinkPortalAccount.mockReturnValue({ ok: true, id: customer.id });
});

test("rejects a non-customer email before looking up an account", async () => {
  const { container, root } = await renderCustomer();
  try {
    await enterEmail(container, "other@example.com");
    await submitFindForm(container);

    expect(container.textContent).toContain(
      "Portal account email must match the customer email."
    );
    expect(mocks.findVehicleOwnerByEmail).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("previews an owner match before linking it", async () => {
  const { container, root } = await renderCustomer();
  try {
    await enterEmail(container, " OWNER@ACCISURE.COM ");
    await submitFindForm(container);

    expect(mocks.findVehicleOwnerByEmail).toHaveBeenCalledWith(
      "owner@accisure.com"
    );
    expect(container.textContent).toContain("Vehicle Owner account found");
    expect(mocks.linkPortalAccount).not.toHaveBeenCalled();

    await act(async () => findButton(container, "Link portal account").click());
    expect(mocks.linkPortalAccount).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:edit"],
      },
      customer.id,
      {
        id: "USR-1001",
        email: customer.email,
        role: "Vehicle Owner",
      }
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("confirms unlink and leaves record removal to the unlink action", async () => {
  const { container, root } = await renderCustomer("USR-1001");
  try {
    await act(async () => findButton(container, "Unlink account").click());
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Unlink portal account?"
    );
    expect(mocks.unlinkPortalAccount).not.toHaveBeenCalled();

    await act(async () => findButton(container, "Confirm unlink").click());
    expect(mocks.unlinkPortalAccount).toHaveBeenCalledWith(
      {
        accountId: "staff-1",
        name: "Amina Tesfaye",
        permissions: ["customer:view", "customer:edit"],
      },
      customer.id
    );
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("hides link and unlink controls without customer edit permission", async () => {
  mocks.canEdit = false;
  const { container, root } = await renderCustomer("USR-1001");
  try {
    expect(container.textContent).toContain("USR-1001");
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector("input")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("lets the server find the portal account in a company API session", async () => {
  mocks.apiMode = true;
  const { container, root } = await renderCustomer();
  try {
    await enterEmail(container, customer.email);
    await submitFindForm(container);

    expect(mocks.findVehicleOwnerByEmail).not.toHaveBeenCalled();
    await act(async () => findButton(container, "Link portal account").click());
    expect(mocks.linkPortalAccount).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "staff-1" }),
      customer.id,
      { id: "", email: customer.email, role: "Vehicle Owner" }
    );
    expect(container.textContent).toContain("Portal account linked.");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
