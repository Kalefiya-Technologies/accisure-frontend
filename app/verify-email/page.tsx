"use client";

import React, { useState } from "react";
import Link from "next/link";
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
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

export default function VerifyEmailPage() {
  const { pendingEmail, verifyEmail, resendVerification } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(pendingEmail ?? "");
  const [code, setCode] = useState("");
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
    setFeedback({
      type: result.ok ? "info" : "error",
      message: result.ok
        ? result.info ?? "Verification instructions resent."
        : result.error ?? "Unable to resend verification.",
    });
  }

  return (
    <AuthPageShell
      badge="ACC-AUTH-FR-003 &middot; Email Verification"
      title="Verify your email address to activate portal access."
      subtitle="We confirm every new policyholder email before allowing sign-in so claims alerts and payout updates always reach the right owner."
    >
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
            <h2 className="text-xl font-bold text-navy">Email Verification</h2>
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
              verification code sent to your inbox. For this demo environment,
              use code{" "}
              <code className="rounded bg-card px-1.5 py-0.5 font-mono font-bold text-primary">
                482910
              </code>
              .
            </p>
          </div>

          <form onSubmit={handleVerify} className="mt-6 space-y-4">
            <TextInput
              label="Registered Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pending@accisure.com"
            />

            <TextInput
              label="6-Digit Verification Code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="482910"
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
            <h3 className="text-lg font-bold text-navy">
              Your account is verified and active
            </h3>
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
    </AuthPageShell>
  );
}
