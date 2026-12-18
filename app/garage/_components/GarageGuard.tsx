"use client";

import { useEffect, type ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { isGarageApiSession } from "@/app/lib/nest-fetch";
import { syncGaragesFromServer, syncRepairsFromServer } from "@/app/lib/staff-workflow-store";

export function GarageGuard({
  breadcrumbs,
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  useEffect(() => {
    if (!isGarageApiSession()) return;
    void syncGaragesFromServer();
    void syncRepairsFromServer();
  }, []);

  return (
    <RoleGuard
      requiredPermission="repair:manage"
      signInPath={isBackendAuthConfigured() ? "/garage/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs}>{children}</AppShell>
    </RoleGuard>
  );
}
