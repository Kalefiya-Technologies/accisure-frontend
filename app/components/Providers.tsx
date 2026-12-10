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
import { INSURANCE_OPS_SEED } from "@/app/lib/insurance-ops-seed";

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
    const seedNames = new Map(
      INSURANCE_OPS_SEED.insuranceCompanies.map((c) => [c.id, c.name])
    );
    for (const account of accounts) {
      if (!account.insurerId || desired.has(account.insurerId)) continue;
      const seedName = seedNames.get(account.insurerId);
      if (seedName) {
        desired.set(account.insurerId, seedName);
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
