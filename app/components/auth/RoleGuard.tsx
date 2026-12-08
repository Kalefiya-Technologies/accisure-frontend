"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import type { Permission } from "@/app/context/AuthContext";
import { canAccessProtectedApp } from "@/app/lib/auth-core";
import { PageLoader } from "@/app/components/ui";

export interface RoleGuardProps {
  requiredPermission?: Permission;
  children: React.ReactNode;
}

/**
 * Enforces authentication, account status, and permission checks on portal routes.
 * - Unauthenticated -> /login
 * - Suspended -> /login?state=suspended
 * - Pending / Unverified -> /verify-otp or /account-pending
 * - Missing permission -> /403
 */
export function RoleGuard({ requiredPermission, children }: RoleGuardProps) {
  const router = useRouter();
  const { currentUser, isHydrated, hasPermission } = useAuth();
  const access = isHydrated && currentUser
    ? canAccessProtectedApp(currentUser)
    : null;
  const accessAllowed = access?.ok;
  const accessRedirect =
    access?.redirectTo === "/login" && currentUser?.status === "Suspended"
      ? "/login?state=suspended"
      : access?.redirectTo;
  const hasRequiredPermission =
    !requiredPermission ||
    (accessAllowed === true && hasPermission(requiredPermission));

  useEffect(() => {
    if (!isHydrated) return;

    if (!currentUser) {
      router.replace("/login");
      return;
    }

    if (!accessAllowed) {
      if (accessRedirect) {
        router.replace(accessRedirect);
      }
      return;
    }

    if (!hasRequiredPermission) {
      router.replace("/403");
    }
  }, [
    isHydrated,
    currentUser,
    accessAllowed,
    accessRedirect,
    hasRequiredPermission,
    router,
  ]);

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <PageLoader label="Initializing AcciSure portal..." />
      </div>
    );
  }

  if (
    !currentUser ||
    accessAllowed !== true ||
    !hasRequiredPermission
  ) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <PageLoader label="Verifying access permissions..." />
      </div>
    );
  }

  return <>{children}</>;
}
