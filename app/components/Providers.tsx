"use client";

import React, { useEffect } from "react";
import { AuthProvider, useAuth } from "@/app/context/AuthContext";
import { InsurerApplicationProvider } from "@/app/context/InsurerApplicationContext";
import { InsuranceOpsProvider, useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { NotificationProvider } from "@/app/context/NotificationContext";
import {
  PlatformOnboardingProvider,
  usePlatformOnboarding,
} from "@/app/context/PlatformOnboardingContext";
import { ToastProvider } from "@/app/components/ui";
import { syncWorkspacesFromApprovedApplications } from "@/app/lib/platform-workspace";

function InsurerDirectorySync() {
  const { accounts } = useAuth();
  const { state: onboardingState, isHydrated: onboardingHydrated } =
    usePlatformOnboarding();
  const {
    state: opsState,
    isHydrated: opsHydrated,
    syncInsuranceCompanies,
  } = useInsuranceOps();

  useEffect(() => {
    if (!onboardingHydrated || !opsHydrated) return;

    const desired = new Map<string, string>();
    for (const app of onboardingState.applications) {
      if (app.status === "Approved" && app.approvedInsurerId) {
        desired.set(app.approvedInsurerId, app.companyName);
      }
    }
    for (const account of accounts) {
      if (!account.insurerId || desired.has(account.insurerId)) continue;
      if (account.companyLegalName?.trim()) {
        desired.set(account.insurerId, account.companyLegalName.trim());
      }
    }

    const list = Array.from(desired.entries()).map(([id, name]) => ({
      id,
      name,
    }));
    const needsSync = list.some((company) => {
      const existing = opsState.insuranceCompanies.find(
        (c) => c.id === company.id
      );
      return !existing || existing.name !== company.name;
    });
    if (needsSync) {
      syncInsuranceCompanies(list);
    }

    syncWorkspacesFromApprovedApplications(onboardingState.applications);
  }, [
    accounts,
    onboardingHydrated,
    onboardingState.applications,
    opsHydrated,
    opsState.insuranceCompanies,
    syncInsuranceCompanies,
  ]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <InsuranceOpsProvider>
          <PlatformOnboardingProvider>
            <InsurerDirectorySync />
            <InsurerApplicationProvider>
              <NotificationProvider>{children}</NotificationProvider>
            </InsurerApplicationProvider>
          </PlatformOnboardingProvider>
        </InsuranceOpsProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
