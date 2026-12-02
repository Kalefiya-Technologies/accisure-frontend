"use client";

import React from "react";
import { AuthProvider } from "@/app/context/AuthContext";
import { ToastProvider } from "@/app/components/ui";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  );
}
