import type { NavigationGroupConfig } from "@/app/lib/dashboard-types";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";

/** Platform areas that are still browser-only; hide when Nest is configured. */
export const PLATFORM_DEMO_NAV_ITEM_IDS = new Set<string>();

/**
 * Platform admin shell navigation. Nest's company dashboard catalog omits these
 * groups, so the AppShell uses this catalog when the signed-in home is /platform.
 */
export const PLATFORM_NAVIGATION_GROUPS: NavigationGroupConfig[] = [
  {
    id: "platform-admin",
    label: "Platform",
    items: [
      {
        id: "nav-platform",
        label: "Dashboard",
        href: "/platform",
        iconKey: "dashboard",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-companies",
        label: "Insurance Companies",
        href: "/platform/companies",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-rsifs",
        label: "RSIFS Organizations",
        href: "/platform/rsifs",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-police",
        label: "Traffic Police Stations",
        href: "/platform/police",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-assessors",
        label: "Independent Assessors",
        href: "/platform/assessors",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-onboarding",
        label: "Onboarding",
        href: "/platform/onboarding",
        iconKey: "invitations",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-subscriptions",
        label: "Subscriptions & Billing",
        href: "/platform/subscriptions",
        iconKey: "finance",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-plans",
        label: "Subscription Plans",
        href: "/platform/plans",
        iconKey: "packages",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-saas",
        label: "SaaS Administration",
        href: "/platform/saas",
        iconKey: "finance",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-users",
        label: "Platform Users & Roles",
        href: "/platform/users",
        iconKey: "users",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-settings",
        label: "Platform Settings",
        href: "/platform/settings",
        iconKey: "control",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-integrations",
        label: "Integrations & Monitoring",
        href: "/platform/integrations",
        iconKey: "integrations",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-support",
        label: "Support Center",
        href: "/platform/support",
        iconKey: "support",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-analytics",
        label: "Platform Analytics",
        href: "/platform/analytics",
        iconKey: "analytics",
        requiredPermission: "platform:view",
      },
    ],
  },
  {
    id: "platform-compliance",
    label: "Compliance & Audit",
    items: [
      {
        id: "nav-compliance-overview",
        label: "Compliance Overview",
        href: "/platform/compliance",
        iconKey: "dashboard",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-companies",
        label: "Company Compliance",
        href: "/platform/compliance/companies",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-issues",
        label: "Compliance Issues",
        href: "/platform/compliance/issues",
        iconKey: "alert",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-notices",
        label: "Compliance Notices & Directives",
        href: "/platform/compliance/notices",
        iconKey: "notifications",
        requiredPermission: "platform:view",
        badge: "New",
      },
      {
        id: "nav-compliance-corrective",
        label: "Corrective Actions",
        href: "/platform/compliance/corrective-actions",
        iconKey: "control",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-audit",
        label: "Audit Logs",
        href: "/platform/compliance/audit-logs",
        iconKey: "audit",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-reports",
        label: "Compliance Reports",
        href: "/platform/compliance/reports",
        iconKey: "reports",
        requiredPermission: "platform:view",
      },
    ],
  },
];

export function shouldHidePlatformDemoNav(): boolean {
  return isBackendAuthConfigured();
}

export function filterPlatformDemoNavigation(
  groups: NavigationGroupConfig[]
): NavigationGroupConfig[] {
  if (!shouldHidePlatformDemoNav()) return groups;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !PLATFORM_DEMO_NAV_ITEM_IDS.has(item.id)
      ),
    }))
    .filter((group) => group.items.length > 0);
}
