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

export default function PoliceLoginPage() {
  const router = useRouter();
  const { establishBackendSession, beginBackendTotpChallenge } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("email") ?? "";
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [registeredNotice] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("registered") === "1";
  });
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
      const outcome = await nestLogin("POLICE", email.trim(), password);
      if (outcome.kind === "mfa") {
        const mfa = beginBackendTotpChallenge({
          mfaToken: outcome.mfaToken,
          portal: "POLICE",
          email: email.trim(),
          rememberMe: true,
        });
        router.push(mfa.redirectTo ?? "/verify-otp");
        return;
      }
      const session = establishBackendSession(outcome.tokens, email.trim(), true);
      if (!session.ok) {
        setError(session.error ?? "Unable to establish the Traffic Police session.");
        return;
      }
      showToast({
        type: "success",
        title: "Signed in",
        message: "Traffic Police workspace ready.",
      });
      router.push(session.redirectTo ?? "/police");
    } catch (caught) {
      setError(
        isNestAuthError(caught)
          ? caught.message
          : "Unable to sign in to the Traffic Police portal."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/login" backLabel="Back to Company Sign In">
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            External Traffic Police Portal
          </p>
          <h1 className="font-display text-2xl text-navy">Traffic Police Sign In</h1>
          <p className="text-sm text-navy/65">
            Sign in with your station officer email or Ethiopian phone number.
          </p>
        </div>
        {registeredNotice ? (
          <AlertBanner
            type="success"
            message="Police organization registered. Sign in below to open your Traffic Police dashboard."
          />
        ) : null}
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
            Sign in to Traffic Police Portal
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
        <p className="text-center text-xs text-navy/60">
          New Traffic Police station?{" "}
          <Link href="/register/police" className="font-semibold text-primary hover:underline">
            Register police organization
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
