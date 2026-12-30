"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import type { Permission } from "@/app/lib/auth-types";
import type { NavigationGroupConfig } from "@/app/lib/dashboard-types";

const ASSESSOR_NAV: NavigationGroupConfig[] = [
  {
    id: "assessor",
    label: "Independent Assessor",
    items: [
      {
        id: "assessor-assignments",
        label: "Assignments",
        href: "/assessor",
        iconKey: "assessments",
        requiredPermission: "assessor:view",
      },
      {
        id: "assessor-staff",
        label: "Firm Staff",
        href: "/assessor/staff",
        iconKey: "users",
        requiredPermission: "assessor:org:view",
      },
    ],
  },
];

export function AssessorGuard({
  requiredPermission = "assessor:view",
  breadcrumbs,
  children,
}: {
  requiredPermission?: Permission;
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  return (
    <RoleGuard
      requiredPermission={requiredPermission}
      signInPath={isBackendAuthConfigured() ? "/assessor/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs} navigationGroupsOverride={ASSESSOR_NAV}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
