// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import type { Customer, OpsActionResult } from "@/app/lib/insurance-ops-types";
import { CustomerForm, type CustomerFormValues } from "./CustomerForm";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children?: ReactNode; href: string }) =>
    createElement("a", props, children),
}));

const values: CustomerFormValues = {
  firstName: "Maya",
  middleName: "",
  lastName: "Stone",
  dateOfBirth: "",
  gender: "",
  email: "maya@example.test",
  phone: "+251900000000",
  alternativePhone: "",
  address: "1 Main Street",
  region: "Central",
  city: "Fairview",
  identificationType: "National ID",
  identificationNumber: "NID-100",
};

const duplicates: Customer[] = [
  {
    id: "customer-duplicate-1",
    ...values,
    verificationStatus: "Verified",
    accountStatus: "Active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "customer-duplicate-2",
    ...values,
    email: "other@example.test",
    verificationStatus: "Pending review",
    accountStatus: "Active",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

test("offers a front-of-ID scan that can fill National ID, passport, or other identification", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(CustomerForm, {
          mode: "create",
          initialValues: values,
          cancelHref: "/customers",
          submit: vi.fn(),
          onSuccess: vi.fn(),
        })
      );
    });

    const labels = Array.from(container.querySelectorAll("button")).map(
      (button) => button.textContent
    );
    expect(labels.some((label) => label?.includes("Scan ID"))).toBe(true);
    expect(labels.some((label) => label?.includes("Upload photo"))).toBe(true);
    expect(container.textContent).toContain("National ID");
    expect(container.textContent).toContain("passport");
    expect(container.textContent).toContain("you do not need the back of the card");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("shows duplicate links before confirmation and acknowledges every detected duplicate", async () => {
  const duplicateResult: OpsActionResult = {
    ok: false,
    error: "Potential duplicates found",
    duplicates,
  };
  const submit = vi
    .fn()
    .mockReturnValueOnce(duplicateResult)
    .mockReturnValueOnce({ ok: true, id: "customer-new" });
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(CustomerForm, {
          mode: "create",
          initialValues: values,
          cancelHref: "/customers",
          submit,
          onSuccess: vi.fn(),
        })
      );
    });

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(
      Array.from(
        container.querySelectorAll('a[href^="/customers/customer-duplicate-"]')
      ).map((link) => link.getAttribute("href"))
    ).toEqual([
      "/customers/customer-duplicate-1",
      "/customers/customer-duplicate-2",
    ]);

    const continueButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Continue to confirmation")
    );
    expect(continueButton).toBeDefined();

    await act(async () => continueButton?.click());
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Create this customer anyway?");
    expect(dialog?.textContent).not.toContain("You reviewed");

    const confirmButton = Array.from(
      dialog?.querySelectorAll("button") ?? []
    ).find((button) => button.textContent?.includes("Create anyway"));
    await act(async () => confirmButton?.click());

    expect(submit).toHaveBeenLastCalledWith(expect.any(Object), {
      acknowledgeDuplicates: true,
      reviewedDuplicateIds: [
        "customer-duplicate-1",
        "customer-duplicate-2",
      ],
    });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
