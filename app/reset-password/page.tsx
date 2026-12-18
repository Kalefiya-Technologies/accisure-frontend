"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  LockKeyhole,
  Phone,
  RefreshCw,
} from "lucide-react";
import type { OtpChallengeSummary } from "@/app/context/AuthContext";
import {
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import {
  isBackendAuthConfigured,
  isNestAuthError,
  nestForgotPassword,
  nestResetPassword,
} from "@/app/lib/backend-auth";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  LoadingSpinner,
  PasswordInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function secondsUntil(iso?: string, nowMs = 0): number {
  if (!iso || nowMs <= 0) return 0;
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / 1000));
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const initialIdentifier =
    searchParams.get("identifier") ??
    searchParams.get("email") ??
    "";
  const initialCode = searchParams.get("code") ?? "";

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [code, setCode] = useState(initialCode);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [challenge, setChallenge] = useState<OtpChallengeSummary | null>(null);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, []);

  const normalizedPhone = normalizeEthiopianPhone(identifier);
  const activeChallenge = challenge;
  const expiresRemaining = secondsUntil(activeChallenge?.expiresAt, nowMs);
  const resendRemaining = secondsUntil(activeChallenge?.resendAvailableAt, nowMs);

  function handleNormalizeBlur() {
    if (normalizedPhone && identifier.trim() !== normalizedPhone) {
      setIdentifier(normalizedPhone);
    }
  }

  async function handleResend() {
    setError(null);
    setInfo(null);
    const parsed = normalizeAuthIdentifier(identifier);
    if (!parsed || parsed.kind !== "email") {
      setFieldErrors({
        identifier: "Enter a valid email address first.",
      });
      return;
    }
    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }
    setIdentifier(parsed.value);
    try {
      await nestForgotPassword(parsed.value);
      setChallenge({
        identifier: parsed.value,
        purpose: "recovery",
        status: "sent",
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        resendAvailableAt: new Date(Date.now() + 60 * 1000).toISOString(),
        remainingResends: 2,
      });
      setInfo("A fresh recovery code was sent to your email.");
    } catch (err) {
      setError(
        isNestAuthError(err)
          ? err.message
          : "Unable to resend recovery OTP."
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const nextErrors: Record<string, string> = {};
    const parsed = normalizeAuthIdentifier(identifier);
    if (!identifier.trim()) {
      nextErrors.identifier = "Email is required.";
    } else if (!parsed || parsed.kind !== "email") {
      nextErrors.identifier = "Enter a valid email address.";
    }
    if (!code.trim()) nextErrors.code = "Recovery OTP code is required.";
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !parsed) return;

    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }

    setIdentifier(parsed.value);
    setSubmitting(true);
    try {
      await nestResetPassword({
        email: parsed.value,
        otpCode: code.trim(),
        newPassword,
      });
      setCompleted(true);
      showToast({
        type: "success",
        title: "Password updated",
        message: "You can now sign in with your new password.",
      });
    } catch (err) {
      setError(
        isNestAuthError(err) ? err.message : "Unable to reset password."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LockKeyhole className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-3xl tracking-tight text-navy">
              Reset password
            </h1>
            <p className="text-sm text-navy/65">
              Enter your recovery OTP and choose a new password.
            </p>
          </div>
        </div>
        {completed ? (
          <StatusBadge status="Verified" showDot />
        ) : activeChallenge ? (
          <StatusBadge
            status={
              activeChallenge.status === "rate-limited"
                ? "Rate Limited"
                : nowMs > 0 && expiresRemaining === 0
                  ? "Expired"
                  : "Recovery Active"
            }
            tone={
              activeChallenge.status === "rate-limited"
                ? "warning"
                : nowMs > 0 && expiresRemaining === 0
                  ? "neutral"
                  : "info"
            }
            showDot
          />
        ) : null}
      </div>

      {error && (
        <div className="mt-5">
          <AlertBanner
            type={activeChallenge?.status === "rate-limited" ? "warning" : "error"}
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {info && (
        <div className="mt-5">
          <AlertBanner
            type="info"
            message={info}
            onDismiss={() => setInfo(null)}
          />
        </div>
      )}

      {!completed ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-6 space-y-4"
        >
          {activeChallenge && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/6 px-4 py-3 text-xs text-navy/80">
              <span>
                Recovery challenge for <strong>{activeChallenge.identifier}</strong>
              </span>
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-navy">
                <Clock className="h-3.5 w-3.5 text-primary" />
                {expiresRemaining > 0
                  ? `Expires in ${formatCountdown(expiresRemaining)}`
                  : "Expired"}
              </span>
            </div>
          )}

          <TextInput
            label="Email"
            type="email"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            onBlur={handleNormalizeBlur}
            placeholder="you@example.com"
            leftIcon={<Phone className="h-4 w-4" />}
            error={fieldErrors.identifier}
          />

          <TextInput
            label="Recovery OTP code"
            required
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter 6-digit OTP"
            helperText="Use the 6-digit recovery OTP issued for your account."
            error={fieldErrors.code}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput
              label="New Password"
              required
              showStrength
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              error={fieldErrors.newPassword}
            />
            <PasswordInput
              label="Confirm New Password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              error={fieldErrors.confirmPassword}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={submitting || resendRemaining > 0}
              onClick={() => void handleResend()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {resendRemaining > 0
                ? `Resend (${resendRemaining}s)`
                : "Resend OTP"}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="flex-1"
              disabled={submitting}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {submitting ? "Updating…" : "Update password"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-6 space-y-4 rounded-lg border border-success/30 bg-success/8 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-navy">
              Password updated
            </h2>
            <p className="mt-1 text-sm text-navy/70">
              You can now sign in with your new password.
            </p>
          </div>
          <Link
            href="/platform/login"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
          >
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="mt-6 border-t border-navy/10 pt-4 text-center text-xs text-navy/65">
        <Link
          href="/forgot-password"
          className="font-semibold text-primary hover:underline"
        >
          Request a new recovery OTP
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthPageShell maxWidth="md">
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthPageShell>
  );
}
