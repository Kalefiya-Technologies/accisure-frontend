"use client";

import { useEffect, type ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import type { Permission } from "@/app/lib/auth-types";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { isGarageApiSession, isGarageSupplierSession } from "@/app/lib/nest-fetch";
import {
  syncGaragesFromServer,
  syncGarageSupplierFromServer,
  syncRepairsFromServer,
} from "@/app/lib/staff-workflow-store";

export function GarageGuard({
  breadcrumbs,
  requiredPermission = "garage:view",
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  requiredPermission?: Permission;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!isGarageApiSession()) return;
    if (isGarageSupplierSession()) {
      void syncGarageSupplierFromServer();
    } else {
      void syncGaragesFromServer();
    }
    void syncRepairsFromServer();
  }, []);

  return (
    <RoleGuard
      requiredPermission={requiredPermission}
      signInPath={isBackendAuthConfigured() ? "/garage/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs}>{children}</AppShell>
    </RoleGuard>
  );
}
