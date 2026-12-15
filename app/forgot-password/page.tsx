"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, KeyRound, Phone, RefreshCw } from "lucide-react";
import type { OtpChallengeSummary } from "@/app/context/AuthContext";
import {
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import {
  isBackendAuthConfigured,
  isNestAuthError,
  nestForgotPassword,
} from "@/app/lib/backend-auth";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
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

export default function ForgotPasswordPage() {
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallengeSummary | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<{
    message: string;
    code: string;
    identifier: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    if (!challenge) return;
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [challenge]);

  const normalizedPhone = normalizeEthiopianPhone(identifier);
  const expiresRemaining = secondsUntil(challenge?.expiresAt, nowMs);
  const resendRemaining = secondsUntil(challenge?.resendAvailableAt, nowMs);

  function handleNormalizeBlur() {
    if (normalizedPhone && identifier.trim() !== normalizedPhone) {
      setIdentifier(normalizedPhone);
    }
  }

  async function submitRecovery() {
    setError(null);

    const parsed = normalizeAuthIdentifier(identifier);
    if (!identifier.trim()) {
      setError("Email address is required.");
      return;
    }
    if (!parsed || parsed.kind !== "email") {
      setError("Enter a valid email address.");
      return;
    }

    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }

    setIdentifier(parsed.value);
    setNowMs(Date.now());
    setSubmitting(true);
    try {
      await nestForgotPassword(parsed.value);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      setChallenge({
        identifier: parsed.value,
        purpose: "recovery",
        status: "sent",
        expiresAt,
        resendAvailableAt: new Date(Date.now() + 60 * 1000).toISOString(),
        remainingResends: 2,
      });
      setRecoveryInfo({
        message:
          "If that account exists, a recovery code was sent to your email.",
        code: "",
        identifier: parsed.value,
      });
      showToast({
        type: "info",
        title: "Check your email",
        message: "Use the 6-digit code from your inbox to reset the password.",
      });
    } catch (err) {
      if (isNestAuthError(err)) {
        setError(err.message);
      } else {
        setError("Unable to reach the authentication service.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitRecovery();
  }

  return (
    <AuthPageShell maxWidth="sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-3xl tracking-tight text-navy">
              Forgot password
            </h1>
            <p className="text-sm text-navy/65">
              Enter your email to receive a real recovery code in your inbox.
            </p>
          </div>
        </div>
        {challenge && (
          <StatusBadge
            status={
              challenge.status === "rate-limited"
                ? "Rate Limited"
                : nowMs > 0 && expiresRemaining === 0
                  ? "Expired"
                  : "Challenge Sent"
            }
            tone={
              challenge.status === "rate-limited"
                ? "warning"
                : nowMs > 0 && expiresRemaining === 0
                  ? "neutral"
                  : "info"
            }
            showDot
          />
        )}
      </div>

      {error && (
        <div className="mt-5">
          <AlertBanner
            type={challenge?.status === "rate-limited" ? "warning" : "error"}
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {recoveryInfo && (
        <div className="mt-5 space-y-3">
          <AlertBanner
            type="success"
            title="Recovery challenge active"
            message={recoveryInfo.message}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/6 p-4">
            <div className="text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-navy">
                  Ready to update your password
                </p>
                {challenge && (
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-navy">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    {expiresRemaining > 0
                      ? `Expires in ${formatCountdown(expiresRemaining)}`
                      : "Expired"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-navy/65">
                Target: <strong>{recoveryInfo.identifier}</strong>
              </p>
            </div>
            <Link
              href={`/reset-password?identifier=${encodeURIComponent(
                recoveryInfo.identifier
              )}`}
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
          label="Email"
          type="email"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          onBlur={handleNormalizeBlur}
          placeholder="you@example.com"
          leftIcon={<Phone className="h-4 w-4" />}
          helperText="We email a 6-digit recovery code to this address."
        />

        <div className="flex flex-wrap items-center gap-3">
          {recoveryInfo && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={submitting || resendRemaining > 0}
              onClick={() => void submitRecovery()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {resendRemaining > 0
                ? `Resend (${resendRemaining}s)`
                : "Resend OTP"}
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="flex-1"
            disabled={submitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            {submitting ? "Sending…" : "Send recovery OTP"}
          </Button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-4 text-xs text-navy/65">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
        <Link
          href="/reset-password"
          className="font-semibold text-navy hover:text-primary"
        >
          Already have an OTP? Reset password
        </Link>
      </div>
    </AuthPageShell>
  );
}
