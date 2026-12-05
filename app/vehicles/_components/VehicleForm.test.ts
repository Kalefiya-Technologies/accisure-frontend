// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import {
  emptyVehicleFormValues,
  VehicleForm,
  type VehicleFormValues,
} from "./VehicleForm";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children?: ReactNode; href: string }) =>
    createElement("a", props, children),
}));

const baseValues: VehicleFormValues = {
  ...emptyVehicleFormValues("2026-12-01"),
  registrationNumber: "ACC-3001",
  make: "Honda",
  model: "Civic",
  year: "2022",
  color: "Blue",
};

function findSubmitButton(container: HTMLElement) {
  return Array.from(container.querySelectorAll("button")).find(
    (button) =>
      button.getAttribute("type") === "submit" &&
      (button.textContent?.includes("Register Vehicle") ||
        button.textContent?.includes("Save Vehicle"))
  );
}

test("create form submits without VIN when the field is blank", async () => {
  const submit = vi.fn().mockReturnValue({ ok: true, id: "vehicle-new" });
  const onSuccess = vi.fn();
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(VehicleForm, {
          mode: "create",
          customerId: "customer-demo-001",
          initialValues: { ...baseValues, vin: "" },
          cancelHref: "/customers/customer-demo-001/vehicles",
          canVerify: false,
          submit,
          onSuccess,
        })
      );
    });

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        registrationNumber: "ACC-3001",
        vin: undefined,
        year: 2022,
      })
    );
    expect(onSuccess).toHaveBeenCalledWith("vehicle-new");
  } finally {
    await act(async () => root.unmount());
  }
});

test("edit form hides verification control without vehicle:verify", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(VehicleForm, {
          mode: "edit",
          vehicleId: "vehicle-demo-001",
          customerId: "customer-demo-001",
          initialValues: {
            ...baseValues,
            vin: "VIN123",
            status: "Active",
            verificationStatus: "Pending",
          },
          cancelHref: "/customers/customer-demo-001/vehicles",
          canVerify: false,
          submit: vi.fn(),
          onSuccess: vi.fn(),
        })
      );
    });

    const labels = Array.from(container.querySelectorAll("label")).map(
      (label) => label.textContent
    );
    expect(labels.some((label) => label?.includes("Verification status"))).toBe(
      true
    );

    const verificationSelect = Array.from(
      container.querySelectorAll("select")
    ).find((select) => {
      const label = select.closest("div")?.querySelector("label");
      return label?.textContent?.includes("Verification status");
    });
    expect(verificationSelect).toBeUndefined();

    const disabledVerification = Array.from(
      container.querySelectorAll("input")
    ).find((input) => input.value === "Pending" && input.disabled);
    expect(disabledVerification).toBeDefined();
    expect(findSubmitButton(container)?.textContent).toContain("Save Vehicle");
  } finally {
    await act(async () => root.unmount());
  }
});

test("edit form exposes verification select when canVerify is true", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(VehicleForm, {
          mode: "edit",
          vehicleId: "vehicle-demo-001",
          customerId: "customer-demo-001",
          initialValues: {
            ...baseValues,
            status: "Active",
            verificationStatus: "Pending",
          },
          cancelHref: "/customers/customer-demo-001/vehicles",
          canVerify: true,
          submit: vi.fn(),
          onSuccess: vi.fn(),
        })
      );
    });

    const verificationSelect = Array.from(
      container.querySelectorAll("select")
    ).find((select) =>
      Array.from(select.options).some((option) => option.value === "Verified")
    );
    expect(verificationSelect).toBeDefined();
    expect(verificationSelect?.disabled).toBe(false);
  } finally {
    await act(async () => root.unmount());
  }
});
