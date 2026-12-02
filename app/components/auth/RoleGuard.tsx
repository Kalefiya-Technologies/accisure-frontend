"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Permission, useAuth } from "@/app/context/AuthContext";
import { PageLoader } from "@/app/components/ui";

export interface RoleGuardProps {
  requiredPermission?: Permission;
  children: React.ReactNode;
}

/**
 * Enforces authentication, account status, and permission checks on portal routes.
 * - Unauthenticated -> /login
 * - Suspended -> /login
 * - Pending / Unverified -> /verify-email or /account-pending
 * - Missing permission -> /403
 */
export function RoleGuard({ requiredPermission, children }: RoleGuardProps) {
  const router = useRouter();
  const { currentUser, isHydrated, hasPermission } = useAuth();

  useEffect(() => {
    if (!isHydrated) return;

    if (!currentUser) {
      router.replace("/login");
      return;
    }

    if (currentUser.status === "Suspended") {
      router.replace("/login");
      return;
    }

    if (!currentUser.emailVerified) {
      router.replace("/verify-email");
      return;
    }

    if (currentUser.status === "Pending") {
      router.replace("/account-pending");
      return;
    }

    if (requiredPermission && !hasPermission(requiredPermission)) {
      router.replace("/403");
    }
  }, [isHydrated, currentUser, requiredPermission, hasPermission, router]);

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <PageLoader label="Initializing AcciSure portal..." />
      </div>
    );
  }

  if (
    !currentUser ||
    currentUser.status !== "Active" ||
    !currentUser.emailVerified ||
    (requiredPermission && !hasPermission(requiredPermission))
  ) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <PageLoader label="Verifying access permissions..." />
      </div>
    );
  }

  return <>{children}</>;
}
