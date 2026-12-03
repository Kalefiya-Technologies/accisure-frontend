import { createElement, type ReactNode } from "react";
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

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => ({
    currentUser: { id: "owner", firstName: "Jo", lastName: "Li", email: "jo@example.test", roles: ["Vehicle Owner"] },
    effectivePermissions: ["claim:view", "notification:view"],
    logout: vi.fn(),
  }),
}));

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
  const render = (maxWidth: "sm" | "md") => {
    const props: AuthPageShellProps = { maxWidth, children: createElement("form", null, "Example form") };
    return renderToStaticMarkup(createElement(AuthPageShell, props));
  };
  expect(render("sm")).toContain("max-w-md");
  expect(render("md")).toContain("max-w-xl");
  expect(render("sm")).toContain("AcciSure Motor Assurance");
  expect(render("sm")).toContain("<form>Example form</form>");
});
