"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, Mail, UserPlus } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  CheckboxField,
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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, getLockoutStatus, rememberedEmail } = useAuth();
  const { showToast } = useToast();

  const initialStateParam = searchParams.get("state");

  const [identifier, setIdentifier] = useState(rememberedEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));

  const [accountState, setAccountState] = useState<"Locked" | "Suspended" | null>(
    initialStateParam === "suspended" ? "Suspended" : null
  );
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [formError, setFormError] = useState<string | null>(
    initialStateParam === "suspended"
      ? "This account has been suspended and cannot access protected screens. Contact a System Administrator."
      : null
  );
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});

  useEffect(() => {
    if (!lockedUntil) return;
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [lockedUntil]);

  const normalizedPhone = normalizeEthiopianPhone(identifier);
  const lockRemainingSeconds =
    lockedUntil && nowMs > 0
      ? Math.max(0, Math.ceil((Date.parse(lockedUntil) - nowMs) / 1000))
      : 0;
  const isLocked = lockRemainingSeconds > 0;

  function handleNormalizeBlur() {
    if (normalizedPhone && identifier.trim() !== normalizedPhone) {
      setIdentifier(normalizedPhone);
    }
    if (identifier.trim()) {
      const lock = getLockoutStatus(identifier);
      if (lock.locked && lock.lockedUntil) {
        setLockedUntil(lock.lockedUntil);
        setAccountState("Locked");
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setAccountState(null);

    const nextFieldErrors: { identifier?: string; password?: string } = {};
    const parsed = normalizeAuthIdentifier(identifier);

    if (!identifier.trim()) {
      nextFieldErrors.identifier = "Email is required.";
    } else if (!parsed) {
      nextFieldErrors.identifier = "Enter a valid email address.";
    }

    if (!password) {
      nextFieldErrors.password = "Password is required.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0 || !parsed) return;

    setIdentifier(parsed.value);

    const result = login(parsed.value, password, rememberMe);
    if (!result.ok) {
      if (result.accountState === "Locked") {
        setAccountState("Locked");
        setLockedUntil(result.lockedUntil ?? null);
      } else if (result.accountState === "Suspended") {
        setAccountState("Suspended");
      }

      setFormError(result.error ?? "Unable to sign in.");
      if (result.redirectTo) {
        router.push(result.redirectTo);
      }
      return;
    }

    showToast({
      type: "success",
      title: "Signed in to AcciSure",
      message: "Welcome back.",
    });
    router.push(result.redirectTo ?? "/dashboard");
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-3xl tracking-tight text-navy">
            Welcome back
          </h1>
          <p className="text-sm text-navy/65">
            Enter your email and password to sign in.
          </p>
        </div>
        {(isLocked || accountState === "Locked") && (
          <StatusBadge status="Locked" tone="error" showDot />
        )}
        {accountState === "Suspended" && (
          <StatusBadge status="Suspended" tone="error" showDot />
        )}
      </div>

      {isLocked && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Account locked (15 minutes)"
            message={`Your account is temporarily locked after 5 unsuccessful attempts. Time remaining: ${formatCountdown(lockRemainingSeconds)}.`}
          />
        </div>
      )}

      {!isLocked && formError && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title={
              accountState === "Suspended"
                ? "Account suspended"
                : accountState === "Locked"
                  ? "Account locked"
                  : "Unable to sign in"
            }
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <TextInput
          label="Email"
          type="email"
          required
          autoComplete="username"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          onBlur={handleNormalizeBlur}
          placeholder="you@example.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={fieldErrors.identifier}
        />

        <PasswordInput
          label="Password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          error={fieldErrors.password}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <CheckboxField
            checked={rememberMe}
            onChange={setRememberMe}
            label="Remember me"
          />
          <Link
            href="/forgot-password"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          disabled={isLocked}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Sign In
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-navy/10 pt-5 text-xs sm:flex-row">
        <span className="text-navy/65">New to AcciSure?</span>
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 bg-page px-4 py-2 font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <UserPlus className="h-3.5 w-3.5 text-primary" />
          Create Account
        </Link>
      </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthPageShell maxWidth="sm">
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <LoginForm />
      </Suspense>
    </AuthPageShell>
  );
}
