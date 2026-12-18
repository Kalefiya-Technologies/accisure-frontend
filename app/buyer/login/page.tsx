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
import { claimSalvageBuyerAccount } from "@/app/lib/salvage-buyer-api";

export default function BuyerLoginPage() {
  const router = useRouter();
  const { establishBackendSession } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"login" | "claim">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [phone, setPhone] = useState("");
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
      const outcome = await nestLogin("BUYER", email.trim().toLowerCase(), password);
      if (outcome.kind === "mfa") {
        setError("Multi-factor verification is not supported on this form.");
        return;
      }
      const session = establishBackendSession(outcome.tokens, email.trim().toLowerCase(), true);
      if (!session.ok) {
        setError(session.error ?? "Unable to establish buyer session.");
        return;
      }
      showToast({ type: "success", title: "Signed in", message: "Salvage buyer portal ready." });
      router.push(session.redirectTo ?? "/buyer");
    } catch (caught) {
      setError(
        isNestAuthError(caught) ? caught.message : "Unable to sign in to the salvage buyer portal."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaim(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await claimSalvageBuyerAccount({
        buyerId: buyerId.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
      });
      showToast({
        type: "success",
        title: "Buyer account claimed",
        message: "Sign in with your email and password.",
      });
      setMode("login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not claim buyer account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/login" backLabel="Back to Company Sign In">
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Salvage Buyer Portal
          </p>
          <h1 className="font-display text-2xl text-navy">
            {mode === "login" ? "Buyer Sign In" : "Claim Approved Buyer"}
          </h1>
          <p className="text-sm text-navy/65">
            {mode === "login"
              ? "Sign in to bid on open salvage lots."
              : "Claim a buyer account registered and approved by an insurance company."}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "login" ? "primary" : "outline"}
            onClick={() => {
              setError(null);
              setMode("login");
            }}
          >
            Sign In
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "claim" ? "primary" : "outline"}
            onClick={() => {
              setError(null);
              setMode("claim");
            }}
          >
            Claim Buyer
          </Button>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-3">
            <TextInput
              label="Buyer email"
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
              Sign in to Buyer Portal
            </Button>
          </form>
        ) : (
          <form onSubmit={handleClaim} className="space-y-3">
            <TextInput
              label="Buyer ID (UUID)"
              required
              value={buyerId}
              onChange={(event) => setBuyerId(event.target.value)}
            />
            <TextInput
              label="Invited buyer email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <TextInput
              label="Phone (+251...)"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <PasswordInput
              label="Create password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Button type="submit" variant="primary" className="w-full" loading={submitting}>
              Activate Buyer Account
            </Button>
          </form>
        )}

        <p className="text-center text-xs text-navy/60">
          Insurer staff?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in on the Company Portal
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
