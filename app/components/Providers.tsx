"use client";

import React from "react";
import { AuthProvider } from "@/app/context/AuthContext";
import { InsurerApplicationProvider } from "@/app/context/InsurerApplicationContext";
import { InsuranceOpsProvider } from "@/app/context/InsuranceOpsContext";
import { NotificationProvider } from "@/app/context/NotificationContext";
import { PlatformOnboardingProvider } from "@/app/context/PlatformOnboardingContext";
import { ToastProvider } from "@/app/components/ui";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <InsurerApplicationProvider>
      <ToastProvider>
        <InsuranceOpsProvider>
          <PlatformOnboardingProvider>
            <NotificationProvider>{children}</NotificationProvider>
          </PlatformOnboardingProvider>
        </InsuranceOpsProvider>
      </ToastProvider>
      </InsurerApplicationProvider>
    </AuthProvider>
  );
}
