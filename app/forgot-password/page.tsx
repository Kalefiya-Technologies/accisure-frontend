"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Mail } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  TextInput,
  useToast,
} from "@/app/components/ui";

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<{
    message: string;
    code: string;
    email: string;
  } | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRecoveryInfo(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Email address is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    const result = requestPasswordReset(trimmed);
    if (!result.ok) {
      setError(result.error ?? "Unable to initiate password recovery.");
      return;
    }

    setRecoveryInfo({
      message:
        result.info ?? "Recovery instructions sent. Proceed to reset password.",
      code: result.recoveryCode ?? "",
      email: trimmed,
    });
    showToast({
      type: "info",
      title: "Recovery code sent",
      message: "Use the code to reset your password.",
    });
  }

  return (
    <AuthPageShell maxWidth="sm">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl tracking-tight text-navy">
            Forgot password
          </h1>
          <p className="text-sm text-navy/65">
            Enter your registered email and we&apos;ll send a recovery code.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {recoveryInfo && (
        <div className="mt-5 space-y-3">
          <AlertBanner
            type="success"
            title="Recovery code sent"
            message={`A recovery code has been sent to ${recoveryInfo.email}. Continue below to reset your password.`}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/6 p-4">
            <div className="text-xs">
              <p className="font-semibold text-navy">
                Ready to update your password
              </p>
              <p className="mt-0.5 text-navy/65">
                Continue to the reset form with your recovery code.
              </p>
            </div>
            <Link
              href={`/reset-password?email=${encodeURIComponent(
                recoveryInfo.email
              )}&code=${encodeURIComponent(recoveryInfo.code)}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-card transition hover:bg-primary/90"
            >
              Reset password
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <TextInput
          label="Registered email address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="owner@accisure.com"
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Send recovery code
        </Button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-4 text-xs text-navy/65">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
        <Link
          href="/reset-password"
          className="font-semibold text-navy hover:text-primary"
        >
          Already have a code? Reset password
        </Link>
      </div>
    </AuthPageShell>
  );
}
