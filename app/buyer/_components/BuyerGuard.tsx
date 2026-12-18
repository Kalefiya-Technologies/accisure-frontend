"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";

export function BuyerGuard({
  breadcrumbs,
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  return (
    <RoleGuard
      requiredPermission="tender:view"
      signInPath={isBackendAuthConfigured() ? "/buyer/login" : "/login"}
    >
      <AppShell breadcrumbs={breadcrumbs}>{children}</AppShell>
    </RoleGuard>
  );
}
