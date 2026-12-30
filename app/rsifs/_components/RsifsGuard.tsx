"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import type { NavigationGroupConfig } from "@/app/lib/dashboard-types";

const RSIFS_NAV: NavigationGroupConfig[] = [
  {
    id: "rsifs",
    label: "RSIFS",
    items: [
      { id: "dashboard", label: "Dashboard", href: "/rsifs", iconKey: "dashboard", requiredPermission: "dashboard:view" },
      { id: "referrals", label: "Referrals", href: "/rsifs/referrals", iconKey: "accidents", requiredPermission: "rsifs:referral:view" },
      { id: "cases", label: "Cases", href: "/rsifs/cases", iconKey: "claims", requiredPermission: "rsifs:referral:view" },
      { id: "approvals", label: "Approvals", href: "/rsifs/approvals", iconKey: "assessments", requiredPermission: "rsifs:committee:decide" },
      { id: "formulas", label: "Formulas", href: "/rsifs/formulas", iconKey: "premium-rules", requiredPermission: "rsifs:formula:view" },
      { id: "payments", label: "Payments", href: "/rsifs/payments", iconKey: "finance", requiredPermission: "rsifs:payment:view" },
      { id: "reports", label: "Reports", href: "/rsifs/reports", iconKey: "reports", requiredPermission: "rsifs:report:view" },
      { id: "employees", label: "Employees", href: "/rsifs/employees", iconKey: "users", requiredPermission: "rsifs:users:view" },
      { id: "organization", label: "Organization", href: "/rsifs/organization", iconKey: "insurers", requiredPermission: "rsifs:org:view" },
      { id: "audit", label: "Audit", href: "/rsifs/audit", iconKey: "audit", requiredPermission: "rsifs:audit:view" },
      { id: "notifications", label: "Notifications", href: "/rsifs/notifications", iconKey: "notifications", requiredPermission: "notification:view" },
    ],
  },
];

export function RsifsGuard({
  breadcrumbs,
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  return (
    <RoleGuard
      requiredPermission="dashboard:view"
      signInPath={isBackendAuthConfigured() ? "/rsifs/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs} navigationGroupsOverride={RSIFS_NAV}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
