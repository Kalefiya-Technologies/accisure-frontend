// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import type { PlatformCompanyWorkspace } from "@/app/lib/platform-workspace";

const mocks = vi.hoisted(() => ({
  workspaces: [] as PlatformCompanyWorkspace[],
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

vi.mock("@/app/context/PlatformOnboardingContext", () => ({
  usePlatformOnboarding: () => ({
    state: { applications: [], invitations: [], reviewHistory: [] },
  }),
}));

vi.mock("@/app/lib/use-platform-workspaces", () => ({
  usePlatformWorkspaces: () => mocks.workspaces,
}));

import PlatformPage from "./page";

const liveCompany: PlatformCompanyWorkspace = {
  id: "08c39c92-a098-48f1-af9a-0ad09020b049",
  name: "kalfiya techinologu",
  status: "Active",
  health: "Active",
  subscriptionStatus: "Trial",
  administratorStatus: "Active",
  administratorName: "Company Admin",
  branches: [],
  branchCount: 1,
  employeeCount: 1,
  plan: "Starter",
  renewalDate: "2027-01-03",
  billingHistory: [],
  createdAt: "2026-12-20T00:00:00.000Z",
  activatedAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
  compliance: {
    licenseVerification: "Verified",
    documentReview: "Verified",
    regulatoryStatus: "Verified",
  },
};

beforeEach(() => {
  mocks.workspaces = [liveCompany];
  window.localStorage.clear();
});

test("shows live Nest company counts on the platform dashboard", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(PlatformPage));
  });

  expect(container.textContent).toContain("Active Companies");
  expect(container.textContent).toMatch(/Active Companies\s*1/);
  expect(container.textContent).toContain("kalfiya techinologu");
  expect(container.textContent).not.toContain("No activated companies yet.");

  await act(async () => {
    root.unmount();
  });
});
