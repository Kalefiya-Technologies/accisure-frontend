"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  LoadingSpinner,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { pendingEmail, verifyEmail, resendVerification } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(
    searchParams.get("email") ?? pendingEmail ?? ""
  );
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [verified, setVerified] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!email.trim()) {
      setFeedback({ type: "error", message: "Please enter your email address." });
      return;
    }
    if (!code.trim()) {
      setFeedback({
        type: "error",
        message: "Please enter your 6-digit verification code.",
      });
      return;
    }

    const result = verifyEmail(email, code);
    if (!result.ok) {
      setFeedback({
        type: "error",
        message: result.error ?? "Verification failed.",
      });
      return;
    }

    setVerified(true);
    setFeedback({
      type: "success",
      message: result.info ?? "Email verified successfully.",
    });
    showToast({
      type: "success",
      title: "Email verified",
      message: "Your account is now Active. You may sign in.",
    });
  }

  function handleResend() {
    if (!email.trim()) {
      setFeedback({
        type: "error",
        message: "Enter your registered email address before resending.",
      });
      return;
    }
    const result = resendVerification(email);
    if (result.ok && result.recoveryCode) {
      setCode(result.recoveryCode);
    }
    setFeedback({
      type: result.ok ? "info" : "error",
      message: result.ok
        ? result.info ?? "Verification instructions resent."
        : result.error ?? "Unable to resend verification.",
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
              verified
                ? "bg-success/12 text-success"
                : "bg-primary/12 text-primary"
            }`}
          >
            {verified ? (
              <MailCheck className="h-5 w-5" />
            ) : (
              <Mail className="h-5 w-5" />
            )}
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy">Email Verification</h1>
            <p className="text-xs text-navy/65">
              Confirm your 6-digit verification code.
            </p>
          </div>
        </div>
        <StatusBadge
          status={verified ? "Verified" : "Pending Verification"}
          showDot
        />
      </div>

      {feedback && (
        <div className="mt-5">
          <AlertBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        </div>
      )}

      {!verified ? (
        <>
          <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/6 p-4 text-xs leading-relaxed text-navy/80">
            <p className="font-semibold text-navy">Verification Instructions</p>
            <p className="mt-1">
              Enter the email address you registered with and the 6-digit
              verification code sent to your inbox to activate your Vehicle
              Owner account.
            </p>
          </div>

          <form onSubmit={handleVerify} className="mt-6 space-y-4">
            <TextInput
              label="Registered Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />

            <TextInput
              label="6-Digit Verification Code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 6-digit code"
              maxLength={6}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleResend}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Resend Code
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Verify Email
              </Button>
            </div>
          </form>
        </>
      ) : (
        <div className="mt-6 space-y-5 rounded-2xl border border-success/30 bg-success/8 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <div>
            <h2 className="text-lg font-bold text-navy">
              Your account is verified and active
            </h2>
            <p className="mt-1 text-xs text-navy/70">
              You can now sign in with <strong>{email}</strong> to access your
              AcciSure portal.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
          >
            Proceed to Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="mt-6 border-t border-navy/10 pt-4 text-center text-xs text-navy/65">
        Back to{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign In
        </Link>
      </div>
    </>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthPageShell maxWidth="sm">
      <Suspense fallback={<LoadingSpinner label="Loading verification..." />}>
        <VerifyEmailContent />
      </Suspense>
    </AuthPageShell>
  );
}
