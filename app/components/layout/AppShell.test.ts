// @vitest-environment jsdom

import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { AuthPageShell, type AuthPageShellProps } from "@/app/components/auth/AuthPageShell";
import type { DashboardNotification, NavigationGroupConfig } from "@/app/lib/dashboard-types";
import { AppShell, type AppShellProps } from "./AppShell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/claims",
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ onNavigate, ...props }: { href: string; children?: ReactNode; onNavigate?: () => void }) => {
    void onNavigate;
    return createElement("a", props);
  },
}));

const baseAuth = {
  currentUser: {
    id: "owner",
    firstName: "Jo",
    lastName: "Li",
    email: "jo@example.test",
    roles: ["Vehicle Owner"],
    companyLegalName: undefined as string | undefined,
  },
  effectivePermissions: ["claim:view", "notification:view"],
  logout: vi.fn(),
};
let auth = baseAuth;

vi.mock("@/app/context/AuthContext", () => ({ useAuth: () => auth }));

vi.mock("@/app/context/NotificationContext", () => ({
  useNotifications: () => ({
    notifications: [{ id: "live", read: false, requiredPermission: "notification:view" }],
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  }),
}));

vi.mock("@/app/components/ui", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/app/components/ui")>(),
  useToast: () => ({ showToast: vi.fn() }),
}));

const groups: NavigationGroupConfig[] = [
  {
    id: "claims", label: "Claim operations", items: [
      { id: "list", label: "Claims queue", href: "/claims", iconKey: "claims", requiredPermission: "view:claims" },
      { id: "new", label: "File a claim", href: "/claims/new", iconKey: "claim-new", requiredPermission: "claim:create" },
    ],
  },
  {
    id: "admin", label: "Administration", items: [
      { id: "users", label: "Manage users", href: "/admin/users", iconKey: "users", requiredPermission: "user:manage" },
    ],
  },
];

const renderShell = (props: AppShellProps) => renderToStaticMarkup(createElement(AppShell, props));

test("filters group overrides in both navigation surfaces and retains the supplied breadcrumb trail", () => {
  const markup = renderShell({
    navigationGroupsOverride: groups,
    breadcrumbs: [{ label: "Work", href: "/dashboard" }, { label: "Current queue" }],
    children: "Claims content",
  });
  expect(markup.match(/Claims queue/g)).toHaveLength(2);
  expect(markup).toContain('aria-current="page"');
  expect(markup).not.toContain("File a claim");
  expect(markup).not.toContain("Administration");
  expect(markup).not.toContain("/admin/users");
  expect(markup).toContain('aria-label="Breadcrumb"');
  expect(markup).toContain("Current queue");
  expect(markup).toContain("Claims content");
});

test("keeps permitted navigation during and after a failed same-account refresh", async () => {
  let rejectRefresh!: (error: Error) => void;
  const pendingRefresh = new Promise<Response>((_, reject) => { rejectRefresh = reject; });
  const fetchDashboard = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ navigationGroups: groups }))
    .mockReturnValueOnce(pendingRefresh)
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const render = () => root.render(createElement(AppShell, null, "Claims content"));
  const links = (href: string) => container.querySelectorAll(`nav[aria-label="Portal navigation"] a[href="${href}"]`);

  try {
    auth = { ...baseAuth, effectivePermissions: [...baseAuth.effectivePermissions, "claim:create"] };
    await act(async () => render());
    expect(links("/claims")).toHaveLength(2);
    expect(links("/claims/new")).toHaveLength(2);

    auth = { ...baseAuth, currentUser: { ...baseAuth.currentUser, firstName: "Joanne" } };
    await act(async () => render());
    expect(fetchDashboard).toHaveBeenCalledTimes(2);
    expect(links("/claims")).toHaveLength(2);
    expect(links("/claims/new")).toHaveLength(0);

    await act(async () => rejectRefresh(new Error("Dashboard unavailable")));
    expect(links("/claims")).toHaveLength(2);
    expect(links("/claims/new")).toHaveLength(0);

    auth = { ...auth, currentUser: { ...auth.currentUser, id: "another-owner" } };
    await act(async () => render());
    expect(fetchDashboard).toHaveBeenCalledTimes(3);
    expect(links("/claims")).toHaveLength(0);
  } finally {
    await act(async () => root.unmount());
    auth = baseAuth;
    fetchDashboard.mockRestore();
    vi.unstubAllGlobals();
  }
});

test("shows the company legal name in workspace chrome", () => {
  auth = {
    ...baseAuth,
    currentUser: {
      ...baseAuth.currentUser,
      companyLegalName: "kalfiya techinologu",
      roles: ["Management"],
    },
  };
  try {
    const markup = renderShell({ children: "Dashboard content" });
    expect(markup).toContain("kalfiya techinologu");
    expect(markup).not.toContain("Insurer workspace");
  } finally {
    auth = baseAuth;
  }
});

test("labels the profile menu with the signed-in person on every workspace", () => {
  auth = {
    ...baseAuth,
    currentUser: {
      ...baseAuth.currentUser,
      firstName: "kalkidan",
      lastName: "fisha",
      email: "+251924704376",
      companyLegalName: "kalfiya techinologu",
      roles: ["Underwriter"],
    },
  };
  try {
    const markup = renderShell({ children: "Underwriter content" });
    expect(markup).toContain('aria-label="Profile menu for kalkidan fisha"');
    expect(markup).toContain("kalkidan fisha");
    expect(markup).not.toContain("malefiya abebawu");
  } finally {
    auth = baseAuth;
  }
});

test("uses live notifications for an empty dashboard override and filters nonempty overrides", () => {
  const forbidden: DashboardNotification = {
    id: "admin", title: "Admin alert", type: "Alert", message: "Admin update", read: false,
    relatedModule: "Admin", relatedRecord: "A1", createdAt: "2026-12-03", requiredPermission: "user:manage",
  };
  const render = (notificationsOverride: DashboardNotification[]) => renderShell({
    navigationGroupsOverride: [],
    notificationsOverride,
    children: "Portal content",
  });
  expect(render([])).toContain('aria-label="Notifications (1 unread)"');
  expect(render([forbidden])).toContain('aria-label="Notifications"');
});

test("centers the auth form slot and honors both supported widths", () => {
  const render = (maxWidth: "sm" | "md" | "lg") => {
    const props: AuthPageShellProps = { maxWidth, children: createElement("form", null, "Example form") };
    return renderToStaticMarkup(createElement(AuthPageShell, props));
  };
  expect(render("sm")).toContain("max-w-md");
  expect(render("md")).toContain("max-w-xl");
  expect(render("lg")).toContain("max-w-2xl");
  expect(render("sm")).toContain("AcciSure platform");
  expect(render("sm")).toContain("<form>Example form</form>");
});

test("renders split auth layout when a hero panel is provided", () => {
  const html = renderToStaticMarkup(
    createElement(
      AuthPageShell,
      {
        maxWidth: "md",
        headerLabel: "Workspace sign in",
        hero: createElement("aside", null, "Ecosystem preview"),
        children: createElement("form", null, "Sign in"),
      } satisfies AuthPageShellProps
    )
  );
  expect(html).toContain("Ecosystem preview");
  expect(html).toContain("Workspace sign in");
  expect(html).toContain("max-w-6xl");
});
