"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import {
  isBackendAuthConfigured,
  isNestAuthError,
  nestLogin,
} from "@/app/lib/backend-auth";

export default function AssessorLoginPage() {
  const router = useRouter();
  const { establishBackendSession, beginBackendTotpChallenge } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }
    setSubmitting(true);
    try {
      const outcome = await nestLogin("ASSESSOR", email.trim(), password);
      if (outcome.kind === "mfa") {
        const mfa = beginBackendTotpChallenge({
          mfaToken: outcome.mfaToken,
          portal: "ASSESSOR",
          email: email.trim(),
          rememberMe: true,
        });
        router.push(mfa.redirectTo ?? "/verify-otp");
        return;
      }
      const session = establishBackendSession(outcome.tokens, email.trim(), true);
      if (!session.ok) {
        setError(
          session.error ?? "Unable to establish the Independent Assessor session."
        );
        return;
      }
      showToast({
        type: "success",
        title: "Signed in",
        message: "Independent Assessor workspace ready.",
      });
      router.push(session.redirectTo ?? "/assessor");
    } catch (caught) {
      setError(
        isNestAuthError(caught)
          ? caught.message
          : "Unable to sign in to the Independent Assessor portal."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/" backLabel="Back to Home">
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            External Independent Assessor Portal
          </p>
          <h1 className="font-display text-2xl text-navy">
            Independent Assessor Sign In
          </h1>
          <p className="text-sm text-navy/65">
            Sign in with your licensed assessor firm email or Ethiopian phone number.
          </p>
        </div>
        {error ? <AlertBanner type="error" message={error} /> : null}
        <form onSubmit={handleLogin} className="space-y-3">
          <TextInput
            label="Email or phone"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <PasswordInput
            label="Password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={submitting}
          >
            Sign in to Assessor Portal
          </Button>
        </form>
        <p className="text-center text-xs text-navy/60">
          <Link
            href="/forgot-password"
            className="font-semibold text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </p>
        <div className="space-y-1.5 border-t border-border pt-3 text-center text-xs text-navy/65">
          <p>
            New independent assessor firm?{" "}
            <Link
              href="/register/assessor"
              className="font-semibold text-primary hover:underline"
            >
              Register Your Assessor Firm &rarr;
            </Link>
          </p>
          <p>
            Already submitted an application?{" "}
            <Link
              href="/register/assessor/status"
              className="font-semibold text-primary hover:underline"
            >
              Check Application Status
            </Link>
          </p>
        </div>
        <p className="text-center text-xs text-navy/60">
          Insurance company staff?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in on the Company Portal
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
