"use client";

import React from "react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { VerifyOtpForm } from "@/app/components/auth/VerifyOtpForm";

export default function VerifyOtpPage() {
  return (
    <AuthPageShell maxWidth="sm">
      <VerifyOtpForm />
    </AuthPageShell>
  );
}
