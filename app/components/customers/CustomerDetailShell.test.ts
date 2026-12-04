import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  retryHydrate: vi.fn(),
  buttonOnClick: undefined as (() => void) | undefined,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/app/components/auth/RoleGuard", () => ({
  RoleGuard: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/app/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) =>
    createElement("main", null, children),
}));

vi.mock("@/app/components/customers/CustomerTabs", () => ({
  CustomerTabs: () => createElement("nav"),
}));

vi.mock("@/app/components/ui", () => ({
  AlertBanner: ({ title, message }: { title: string; message: string }) =>
    createElement("aside", null, title, message),
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick: () => void;
  }) => {
    mocks.buttonOnClick = onClick;
    return createElement("button", null, children);
  },
  EmptyState: ({ title }: { title: string }) =>
    createElement("section", null, title),
  PageHeader: () => createElement("header"),
  PageLoader: () => createElement("div", null, "Loading"),
  StatusBadge: () => createElement("span"),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    hasPermission: () => false,
  }),
}));

vi.mock("@/app/context/InsuranceOpsContext", () => ({
  useInsuranceOps: () => ({
    state: {},
    storageStatus: "unsupported_newer_version",
    isHydrated: true,
    retryHydrate: mocks.retryHydrate,
  }),
}));

vi.mock("@/app/customers/customer-detail-core", () => ({
  buildCustomerDetail: () => null,
}));

vi.mock("@/app/lib/insurance-ops-core", () => ({
  todayDateOnly: () => "2026-12-03",
}));

import { CustomerDetailShell } from "./CustomerDetailShell";

describe("CustomerDetailShell compatibility state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.buttonOnClick = undefined;
  });

  it("shows only the compatibility alert and retry action instead of 404", () => {
    const markup = renderToStaticMarkup(
      createElement(CustomerDetailShell, {
        customerId: "CUS-404",
        children: createElement("div", null, "Customer content"),
      })
    );

    expect(markup).toContain("Stored data is from a newer version");
    expect(markup).toContain("Retry");
    expect(markup).not.toContain("Customer not found");

    mocks.buttonOnClick?.();
    expect(mocks.retryHydrate).toHaveBeenCalledOnce();
  });
});
