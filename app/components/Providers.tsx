"use client";

import React from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/app/context/AuthContext";
import { InsurerApplicationProvider } from "@/app/context/InsurerApplicationContext";
import { PlatformOnboardingProvider } from "@/app/context/PlatformOnboardingContext";
import { ToastProvider } from "@/app/components/ui";

const WorkspaceProviders = dynamic(() =>
  import("./WorkspaceProviders").then((mod) => mod.WorkspaceProviders)
);

const LIGHT_EXACT_PATHS = new Set([
  "/",
  "/services",
  "/about",
  "/how-it-works",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/guest-report",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/verify-otp",
  "/verify-email",
  "/account-pending",
  "/insurer-apply",
  "/platform/login",
  "/portal/login",
  "/garage/login",
  "/garage/register",
  "/buyer/login",
  "/rsifs/login",
  "/police/login",
  "/assessor/login",
]);

export function usesLightProviders(pathname: string | null): boolean {
  if (!pathname) return false;
  if (LIGHT_EXACT_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/register")) return true;
  if (pathname.startsWith("/invite")) return true;
  return false;
}

function LightProviders({ children }: { children: React.ReactNode }) {
  return (
    <PlatformOnboardingProvider>
      <InsurerApplicationProvider>{children}</InsurerApplicationProvider>
    </PlatformOnboardingProvider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const inner = usesLightProviders(pathname) ? (
    <LightProviders>{children}</LightProviders>
  ) : (
    <WorkspaceProviders>{children}</WorkspaceProviders>
  );

  return (
    <AuthProvider>
      <ToastProvider>{inner}</ToastProvider>
    </AuthProvider>
  );
}
