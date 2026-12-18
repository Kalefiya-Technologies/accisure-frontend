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

export default function CustomerPortalLoginPage() {
  const router = useRouter();
  const { establishBackendSession } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }
    setSubmitting(true);
    try {
      const outcome = await nestLogin("CUSTOMER", email.trim().toLowerCase(), password);
      if (outcome.kind === "mfa") {
        setError("Multi-factor verification is not enabled on customer portal login.");
        return;
      }
      const session = establishBackendSession(outcome.tokens, email.trim().toLowerCase(), true);
      if (!session.ok) {
        setError(session.error ?? "Unable to establish session.");
        return;
      }
      showToast({ type: "success", title: "Signed in", message: "Welcome to your portal." });
      router.push(session.redirectTo ?? "/portal");
    } catch (caught) {
      setError(
        isNestAuthError(caught) ? caught.message : "Unable to sign in to the customer portal."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/portal" backLabel="Back to Portal">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Vehicle Owner Portal
          </p>
          <h1 className="font-display text-2xl text-navy">Customer Sign In</h1>
          <p className="text-sm text-navy/65">
            Track your active policies, vehicles, claims, and settlements.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <TextInput
          label="Email"
          type="email"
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
        <Button type="submit" variant="primary" className="w-full" loading={submitting}>
          Sign in
        </Button>

        <div className="flex items-center justify-between text-xs text-navy/65">
          <Link href="/portal/register" className="font-semibold text-primary hover:underline">
            Create customer account
          </Link>
          <Link href="/forgot-password" className="hover:underline">
            Forgot password?
          </Link>
        </div>
      </form>
    </AuthPageShell>
  );
}
