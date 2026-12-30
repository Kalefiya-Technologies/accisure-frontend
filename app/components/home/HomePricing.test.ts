// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  nestListPublicPlans: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children?: ReactNode }) =>
    createElement("a", { href }, children),
}));

vi.mock("@/app/lib/public-api", () => ({
  nestListPublicPlans: mocks.nestListPublicPlans,
}));

vi.mock("./Reveal", () => ({
  Reveal: ({ children }: { children?: ReactNode }) =>
    createElement("div", null, children),
}));

import { HomePricing } from "./HomePricing";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.nestListPublicPlans.mockResolvedValue([
    {
      id: "plan-starter",
      code: "starter",
      name: "Starter",
      description: "Core CRM and claims for a new insurer workspace.",
      monthlyPriceEtb: 12000,
      yearlyPriceEtb: 120000,
      maxUsers: 8,
      maxCustomers: 200,
      maxClaimsPerMonth: 40,
      maxBranches: 1,
      maxStorageMb: 2048,
      modules: ["crm", "claims"],
      supportLevel: "Email support",
      trialEligible: true,
      trialDays: 14,
      features: ["CRM", "Claims"],
    },
    {
      id: "plan-enterprise",
      code: "enterprise",
      name: "Enterprise",
      description: "Full platform for a multi-branch insurer.",
      monthlyPriceEtb: 45000,
      yearlyPriceEtb: 450000,
      maxUsers: null,
      maxCustomers: null,
      maxClaimsPerMonth: null,
      maxBranches: null,
      maxStorageMb: null,
      modules: ["crm", "claims", "finance"],
      supportLevel: "Dedicated account manager",
      trialEligible: true,
      trialDays: 14,
      features: ["All modules"],
    },
    {
      id: "plan-custom",
      code: "custom",
      name: "Custom",
      description: "Negotiated modules, limits, and pricing for one insurer.",
      monthlyPriceEtb: 0,
      yearlyPriceEtb: 0,
      maxUsers: null,
      maxCustomers: null,
      maxClaimsPerMonth: null,
      maxBranches: null,
      maxStorageMb: null,
      modules: [],
      supportLevel: "As contracted",
      trialEligible: false,
      trialDays: 0,
      features: ["Negotiated employee and branch caps"],
    },
  ]);
});

test("shows catalog amounts and trial offers without company usage", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(HomePricing));
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(container.textContent).toContain("Starter");
  expect(container.textContent).toContain("Enterprise");
  expect(container.textContent).toContain("Employees: 8");
  expect(container.textContent).toContain("Dedicated account manager");
  expect(container.textContent).toContain("12,000 ETB / month");
  expect(container.textContent).toContain("120,000 ETB / year");
  expect(container.textContent).toContain("45,000 ETB / month");
  expect(container.textContent).toContain("450,000 ETB / year");
  expect(container.textContent).toContain("14-day free trial");
  expect(container.textContent).toContain("Start Starter trial");
  expect(container.textContent).toContain("Negotiated");
  expect(container.textContent).not.toContain("used ·");
  expect(container.textContent).not.toContain("Actual usage");
  expect(container.textContent).not.toContain("agreedMonthly");
});

test("does not update plans after the pricing section unmounts", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  let resolvePlans: ((value: unknown) => void) | undefined;
  mocks.nestListPublicPlans.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePlans = resolve;
      })
  );
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(" "));
    originalError(...args);
  };

  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(HomePricing));
  });
  await act(async () => {
    root.unmount();
  });
  await act(async () => {
    resolvePlans?.([]);
    await Promise.resolve();
  });
  console.error = originalError;

  expect(errors.join("\n")).not.toMatch(/unmounted|hasn't mounted yet/i);
});
