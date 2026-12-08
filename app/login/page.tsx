"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  Phone,
  ShieldAlert,
  Smartphone,
  UserPlus,
} from "lucide-react";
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
  const {
    login,
    requestOtp,
    verifyTotpLogin,
    cancelTotpLogin,
    getLockoutStatus,
    pendingTotpIdentifier,
    rememberedEmail,
  } = useAuth();
  const { showToast } = useToast();

  const initialStateParam = searchParams.get("state");

  const [authMode, setAuthMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState(rememberedEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [totpCode, setTotpCode] = useState("");
  const [awaitingTotp, setAwaitingTotp] = useState(Boolean(pendingTotpIdentifier));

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
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
    totp?: string;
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
    setInfoNotice(null);
    setAccountState(null);

    const nextFieldErrors: { identifier?: string; password?: string } = {};
    const parsed = normalizeAuthIdentifier(identifier);

    if (!identifier.trim()) {
      nextFieldErrors.identifier = "Phone number (+251) or email address is required.";
    } else if (!parsed) {
      nextFieldErrors.identifier =
        "Enter a valid Ethiopian phone (+2519XXXXXXXX / 09XXXXXXXX) or email address.";
    }

    if (authMode === "password" && !password) {
      nextFieldErrors.password = "Password is required.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0 || !parsed) return;

    setIdentifier(parsed.value);

    if (authMode === "otp") {
      const otpRes = requestOtp(parsed.value, "login");
      if (!otpRes.ok) {
        if (otpRes.accountState === "Locked") {
          setAccountState("Locked");
          setLockedUntil(otpRes.lockedUntil ?? null);
        } else if (otpRes.accountState === "Suspended") {
          setAccountState("Suspended");
        }
        setFormError(otpRes.error ?? "Unable to send login OTP.");
        return;
      }

      showToast({
        type: "info",
        title: "OTP sent",
        message: otpRes.info ?? "Check your phone or email for your 6-digit OTP.",
      });
      const codeQuery = otpRes.recoveryCode
        ? `&code=${encodeURIComponent(otpRes.recoveryCode)}`
        : "";
      router.push(
        `/verify-otp?identifier=${encodeURIComponent(parsed.value)}&purpose=login${codeQuery}`
      );
      return;
    }

    const result = login(parsed.value, password, rememberMe);
    if (!result.ok) {
      if (result.requiresTotp) {
        setAwaitingTotp(true);
        setInfoNotice(
          result.info ??
            "Enter the 6-digit TOTP code from your authenticator app to complete sign-in."
        );
        return;
      }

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

  function handleTotpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setInfoNotice(null);

    if (!/^\d{6}$/.test(totpCode.trim())) {
      setFieldErrors({ totp: "Enter the 6-digit TOTP authenticator code." });
      return;
    }
    setFieldErrors({});

    const result = verifyTotpLogin(
      pendingTotpIdentifier ?? identifier,
      totpCode.trim(),
      rememberMe
    );
    if (!result.ok) {
      if (result.accountState === "Locked") {
        setAwaitingTotp(false);
        setAccountState("Locked");
        setLockedUntil(result.lockedUntil ?? null);
      } else if (result.accountState === "Suspended") {
        setAwaitingTotp(false);
        setAccountState("Suspended");
      }
      setFormError(result.error ?? "Unable to verify TOTP code.");
      return;
    }

    showToast({
      type: "success",
      title: "Signed in to AcciSure",
      message: "Staff two-factor authentication verified.",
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
            Sign in to your AcciSure account using your +251 phone or email.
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

      {infoNotice && (
        <div className="mt-5">
          <AlertBanner
            type="info"
            title="Two-factor authentication"
            message={infoNotice}
            onDismiss={() => setInfoNotice(null)}
          />
        </div>
      )}

      {awaitingTotp ? (
        <form onSubmit={handleTotpSubmit} noValidate className="mt-6 space-y-4">
          <div className="rounded-lg border border-navy/10 bg-page p-4 text-xs text-navy/80">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-navy">Staff TOTP Verification</p>
                <p className="mt-0.5">
                  Account:{" "}
                  <strong className="text-navy">
                    {pendingTotpIdentifier ?? identifier}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          <TextInput
            label="6-digit Authenticator Code (TOTP)"
            required
            inputMode="numeric"
            maxLength={6}
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            placeholder="000000"
            leftIcon={<KeyRound className="h-4 w-4" />}
            error={fieldErrors.totp}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                cancelTotpLogin();
                setAwaitingTotp(false);
                setTotpCode("");
                setInfoNotice(null);
              }}
            >
              Back
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isLocked}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Verify &amp; Sign In
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-navy/12 bg-page p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("password");
                setFormError(null);
              }}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition ${
                authMode === "password"
                  ? "bg-card text-navy shadow-2xs"
                  : "text-navy/65 hover:text-navy"
              }`}
            >
              Password Sign-In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("otp");
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
                authMode === "otp"
                  ? "bg-card text-navy shadow-2xs"
                  : "text-navy/65 hover:text-navy"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              OTP Sign-In
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <TextInput
              label="Phone Number (+251) or Email"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onBlur={handleNormalizeBlur}
              placeholder="+251911000000 or you@example.com"
              leftIcon={<Phone className="h-4 w-4" />}
              helperText={
                normalizedPhone
                  ? `Normalized: ${normalizedPhone}`
                  : "Ethiopian numbers (09XXXXXXXX / +2519XXXXXXXX) or email."
              }
              error={fieldErrors.identifier}
            />

            {authMode === "password" && (
              <>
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
              </>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isLocked}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {authMode === "otp" ? "Send Login OTP" : "Sign In"}
            </Button>
          </form>
        </>
      )}

      <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-navy/10 pt-5 text-xs sm:flex-row">
        <span className="text-navy/65">New to AcciSure?</span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/verify-otp"
            className="font-semibold text-primary hover:underline"
          >
            Verify OTP
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 bg-page px-4 py-2 font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
          >
            <UserPlus className="h-3.5 w-3.5 text-primary" />
            Create Account
          </Link>
        </div>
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
