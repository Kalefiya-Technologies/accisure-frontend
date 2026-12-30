"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import type { Permission } from "@/app/lib/auth-types";
import type { NavigationGroupConfig } from "@/app/lib/dashboard-types";

const POLICE_NAV: NavigationGroupConfig[] = [
  {
    id: "police",
    label: "Traffic Police",
    items: [
      {
        id: "police-investigations",
        label: "Traffic Police Dashboard",
        href: "/police",
        iconKey: "accidents",
        requiredPermission: "police:view",
      },
      {
        id: "police-investigator",
        label: "Investigator Dashboard",
        href: "/police/investigator",
        iconKey: "investigations",
        requiredPermission: "police:investigate",
      },
      {
        id: "police-guest-reports",
        label: "Guest Reports",
        href: "/police/guest-reports",
        iconKey: "reports",
        requiredPermission: "police:guest:view",
      },
      {
        id: "police-officers",
        label: "Station Officers",
        href: "/police/officers",
        iconKey: "users",
        requiredPermission: "police:org:view",
      },
    ],
  },
];

export function PoliceGuard({
  requiredPermission = "police:view",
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
      signInPath={isBackendAuthConfigured() ? "/police/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs} navigationGroupsOverride={POLICE_NAV}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
