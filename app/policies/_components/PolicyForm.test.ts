// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import {
  PolicyForm,
  emptyPolicyFormValues,
  type PolicyFormValues,
} from "./PolicyForm";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children?: ReactNode; href: string }) =>
    createElement("a", props, children),
}));

const baseValues: PolicyFormValues = {
  ...emptyPolicyFormValues({
    insuranceCompanyId: "insurer-demo-001",
    coverageDetails: "Comprehensive motor cover",
    sumInsured: "25000",
    deductible: "500",
    startDate: "2026-12-01",
    endDate: "2027-11-30",
  }),
};

test("create form vehicle select includes only active ownership for the customer", async () => {
  const seed = createInsuranceOpsSeed();
  const state = {
    ...seed,
    vehicles: [
      ...seed.vehicles,
      {
        id: "vehicle-inactive-001",
        customerId: "customer-demo-001",
        registrationNumber: "ACC-INACTIVE",
        make: "Nissan",
        model: "Leaf",
        year: 2020,
        color: "White",
        vehicleType: "Private" as const,
        ownershipStartDate: "2024-01-01",
        ownershipEndDate: "2025-01-01",
        verificationStatus: "Verified" as const,
        status: "Inactive" as const,
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      },
      {
        id: "vehicle-other-001",
        customerId: "customer-demo-002",
        registrationNumber: "ACC-OTHER",
        make: "Kia",
        model: "Soul",
        year: 2022,
        color: "Red",
        vehicleType: "Private" as const,
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified" as const,
        status: "Active" as const,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  };

  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  try {
    await act(async () => {
      root.render(
        createElement(PolicyForm, {
          mode: "create",
          customerId: "customer-demo-001",
          state,
          insuranceCompanies: state.insuranceCompanies,
          initialValues: baseValues,
          cancelHref: "/customers/customer-demo-001/policies",
          submit: vi.fn(),
          onSuccess: vi.fn(),
        })
      );
    });

    const options = Array.from(container.querySelectorAll("select option")).map(
      (option) => option.textContent ?? ""
    );

    expect(options.some((label) => label.includes("ACC-1042"))).toBe(true);
    expect(options.some((label) => label.includes("ACC-INACTIVE"))).toBe(false);
    expect(options.some((label) => label.includes("ACC-OTHER"))).toBe(false);
    expect(options.some((label) => label.includes("ACC-2098"))).toBe(false);
  } finally {
    await act(async () => root.unmount());
  }
});
