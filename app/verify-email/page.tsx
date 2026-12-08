"use client";

import React, { Suspense } from "react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { VerifyOtpForm } from "@/app/components/auth/VerifyOtpForm";
import { LoadingSpinner } from "@/app/components/ui";

export default function VerifyEmailPage() {
  return (
    <AuthPageShell maxWidth="sm">
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <VerifyOtpForm />
      </Suspense>
    </AuthPageShell>
  );
}
