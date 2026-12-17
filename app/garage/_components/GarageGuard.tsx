"use client";

import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell, type BreadcrumbItem } from "@/app/components/layout/AppShell";
import type { ReactNode } from "react";

export function GarageGuard({
  breadcrumbs,
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  return (
    <RoleGuard requiredPermission="repair:manage" signInPath="/login">
      <AppShell breadcrumbs={breadcrumbs}>{children}</AppShell>
    </RoleGuard>
  );
}
