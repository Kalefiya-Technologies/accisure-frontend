// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  nestCompanyBilling: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children?: ReactNode }) =>
    createElement("a", { href }, children),
}));

vi.mock("@/app/components/auth/RoleGuard", () => ({
  RoleGuard: ({ children }: { children: ReactNode }) => createElement("div", null, children),
}));

vi.mock("@/app/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

vi.mock("@/app/components/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/components/ui")>()),
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/app/lib/nest-fetch", () => ({
  nestErrorMessage: (error: unknown) => String(error),
}));

vi.mock("@/app/lib/use-company-api-session", () => ({
  useCompanyApiSession: () => true,
}));

vi.mock("@/app/lib/billing-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/billing-api")>()),
  nestCompanyBilling: mocks.nestCompanyBilling,
}));

import CompanyBillingPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.nestCompanyBilling.mockResolvedValue({
    subscription: {
      id: "sub-1",
      companyId: "co-1",
      companyName: "Ethio Safe Insurance",
      companyStatus: "ACTIVE",
      planCode: "starter",
      planName: "Starter",
      status: "TRIALING",
      billingPeriod: "MONTHLY",
      trialEndsAt: null,
      currentPeriodEnd: null,
      canceledAt: null,
      startedAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      invoices: [],
    },
    usage: {
      companyId: "co-1",
      planCode: "starter",
      periodStart: "2026-12-01T00:00:00.000Z",
      counts: {
        users: 9,
        customers: 12,
        vehicles: 10,
        policies: 8,
        claimsThisMonth: 3,
        accidentsThisMonth: 1,
      },
      limits: {
        maxUsers: 8,
        maxCustomers: 200,
        maxClaimsPerMonth: 40,
        companyLimit: 1,
      },
      overage: { users: true, customers: false, claims: false },
    },
  });
});

test("renders usage meters when usage has no meters, counts, or limits", async () => {
  mocks.nestCompanyBilling.mockResolvedValue({
    subscription: {
      id: "sub-1",
      companyId: "co-1",
      companyName: "Ethio Safe Insurance",
      companyStatus: "ACTIVE",
      planCode: "starter",
      planName: "Starter",
      status: "TRIALING",
      billingPeriod: "MONTHLY",
      trialEndsAt: null,
      currentPeriodEnd: null,
      canceledAt: null,
      startedAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      invoices: [],
    },
    usage: {
      companyId: "co-1",
      planCode: "starter",
      periodStart: "2026-12-01T00:00:00.000Z",
    },
  });

  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(CompanyBillingPage));
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(container.textContent).toContain("Usage this month");
  expect(container.textContent).toContain("Users");
  expect(container.textContent).toContain("unlimited");
});

test("renders usage meters when the billing payload omits meters", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(CompanyBillingPage));
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(container.textContent).toContain("Usage this month");
  expect(container.textContent).toContain("Users");
  expect(container.textContent).toContain("9 / 8");
  expect(container.textContent).toContain("Vehicles");
  expect(container.textContent).toContain("Trial access is active");
});

test("shows payment required, invoice pay actions, and active countdown", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  mocks.nestCompanyBilling.mockResolvedValue({
    subscription: {
      id: "sub-1",
      companyId: "co-1",
      companyName: "Ethio Safe Insurance",
      companyStatus: "ACTIVE",
      planCode: "custom",
      planName: "Custom",
      status: "PAYMENT_PENDING",
      billingPeriod: "MONTHLY",
      trialEndsAt: null,
      currentPeriodEnd: null,
      canceledAt: null,
      startedAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      invoices: [
        {
          id: "inv-1",
          referenceNumber: "INV-2026-00001",
          amount: "12000.00",
          currency: "ETB",
          status: "OPEN",
          periodStart: "2026-12-23T00:00:00.000Z",
          periodEnd: "2027-01-22T00:00:00.000Z",
          dueDate: "2027-01-22T00:00:00.000Z",
          subtotal: "12000.00",
          taxAmount: "0.00",
          taxRateBps: 0,
          companyName: "Ethio Safe Insurance",
          companyTin: "0001234567",
          paidAt: null,
          railProvider: null,
          railReference: null,
          failureReason: null,
          createdAt: "2026-12-23T00:00:00.000Z",
        },
      ],
    },
    usage: {
      companyId: "co-1",
      planCode: "custom",
      periodStart: "2026-12-01T00:00:00.000Z",
      counts: {
        users: 1,
        customers: 0,
        vehicles: 0,
        policies: 0,
        claimsThisMonth: 0,
        accidentsThisMonth: 0,
      },
      limits: {
        maxUsers: null,
        maxCustomers: null,
        maxClaimsPerMonth: null,
        companyLimit: 1,
      },
      overage: { users: false, customers: false, claims: false },
    },
  });

  await act(async () => {
    root.render(createElement(CompanyBillingPage));
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(container.textContent).toContain("Payment is required");
  expect(container.textContent).toContain("INV-2026-00001");
  expect(container.textContent).toContain("Bank transfer");
  expect(container.textContent).toContain("Payment rail: sandbox");
  expect(container.textContent).not.toContain("Pay with Chapa");
  expect(container.textContent).not.toContain("Pay with Telebirr");
});

test("shows the paid expiration countdown once the subscription is active", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  mocks.nestCompanyBilling.mockResolvedValue({
    subscription: {
      id: "sub-1",
      companyId: "co-1",
      companyName: "Ethio Safe Insurance",
      companyStatus: "ACTIVE",
      planCode: "starter",
      planName: "Starter",
      status: "ACTIVE",
      billingPeriod: "MONTHLY",
      trialEndsAt: null,
      currentPeriodEnd: "2027-01-22T00:00:00.000Z",
      daysRemaining: 30,
      canceledAt: null,
      startedAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
      invoices: [],
    },
    usage: {
      companyId: "co-1",
      planCode: "starter",
      periodStart: "2026-12-23T00:00:00.000Z",
      counts: {
        users: 1,
        customers: 0,
        vehicles: 0,
        policies: 0,
        claimsThisMonth: 0,
        accidentsThisMonth: 0,
      },
      limits: {
        maxUsers: 8,
        maxCustomers: 200,
        maxClaimsPerMonth: 40,
        companyLimit: 1,
      },
      overage: { users: false, customers: false, claims: false },
    },
  });

  await act(async () => {
    root.render(createElement(CompanyBillingPage));
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(container.textContent).toContain("Subscription is active");
  expect(container.textContent).toContain("30 days remaining until expiration");
});
