// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, test, vi } from "vitest";
import { createPlatformOnboardingReviewFixture } from "@/app/lib/platform-onboarding-seed";

const mocks = vi.hoisted(() => ({
  state: undefined as ReturnType<typeof createPlatformOnboardingReviewFixture> | undefined,
  startReview: vi.fn(),
  requestMoreDocuments: vi.fn(),
  verifyLicenceManually: vi.fn(),
  decideApplication: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "APP-ETH-2026-001" }),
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

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: { id: "USR-1004", firstName: "David", lastName: "Kerr" },
    effectivePermissions: ["user:manage", "role:manage"],
  }),
}));

vi.mock("@/app/context/NotificationContext", () => ({
  useNotifications: () => ({ emitSystemNotification: vi.fn() }),
}));

vi.mock("@/app/lib/backend-auth", () => ({
  isBackendAuthConfigured: () => true,
}));

vi.mock("@/app/context/PlatformOnboardingContext", () => ({
  usePlatformOnboarding: () => ({
    state: mocks.state,
    startReview: mocks.startReview,
    requestMoreDocuments: mocks.requestMoreDocuments,
    verifyLicenceManually: mocks.verifyLicenceManually,
    decideApplication: mocks.decideApplication,
    inviteApprovedCompany: vi.fn(),
  }),
}));

import InsurerApplicationDetailPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state = createPlatformOnboardingReviewFixture();
  mocks.verifyLicenceManually.mockReturnValue({ ok: true, data: null });
});

test("displays manual-only distinction and disables Approve until Verified check exists", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(InsurerApplicationDetailPage));
  });

  expect(container.textContent).toContain("Automated licence verification is not included in this MVP");
  expect(container.textContent).toContain("Manual Document Review");
  expect(container.textContent).toContain("Nyala Motor & General Assurance S.C.");
  expect(container.textContent).toContain("MT/AA/2/0014829/2018");
  expect(container.textContent).toContain("NBE-INS-MOT-042");

  const approveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
    b.textContent?.includes("Approve & Invite")
  );
  expect(approveBtn).toBeDefined();
  expect(approveBtn?.disabled).toBe(true);
  expect(container.textContent).toContain("Approve & Invite");

  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});
