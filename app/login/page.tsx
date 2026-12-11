"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  ClipboardList,
  KeyRound,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { LoginEcosystemHero } from "@/app/components/auth/LoginEcosystemHero";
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

const PLATFORM_FEATURES = [
  "Multi-Company Workspaces",
  "Branch Management",
  "Employee & Role Management",
  "Audit & Compliance Tracking",
  "Subscription Management",
  "Analytics & Reporting",
] as const;

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LoginForm({ entry = "public" }: { entry?: "public" | "platform" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, logout, getLockoutStatus, rememberedEmail } = useAuth();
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
      ? "This account has been suspended and cannot access protected screens. Contact a Platform Administrator."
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
    completeSignIn(parsed.value, password);
  }

  function completeSignIn(nextIdentifier: string, nextPassword: string) {
    const result = login(nextIdentifier, nextPassword, rememberMe);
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

    const openedPlatform = result.redirectTo === "/platform";
    if (entry === "public" && openedPlatform) {
      logout();
      setFormError(
        "Platform Administrator accounts must use Platform Login at /platform/login."
      );
      return;
    }
    if (entry === "platform" && !openedPlatform) {
      logout();
      setFormError(
        "This is Platform Login only. Insurance company staff must use Company Login."
      );
      return;
    }

    showToast({
      type: "success",
      title:
        entry === "platform"
          ? "Signed in to Platform Control"
          : "Signed in to company workspace",
      message: "Welcome back.",
    });
    router.push(result.redirectTo ?? "/dashboard");
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan">
            {entry === "platform" ? "Platform login" : "Company login"}
          </p>
          <h1 className="font-display text-3xl tracking-tight text-navy">
            {entry === "platform"
              ? "Platform Administrator sign in"
              : "Company workspace sign in"}
          </h1>
          <p className="text-sm text-navy/65">
            {entry === "platform"
              ? "Sign in to manage insurer onboarding, invitations and platform governance. This does not open a company workspace."
              : "Sign in to your insurance company workspace to manage policies, claims, staff and operations."}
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
          autoComplete={entry === "platform" ? "off" : "username"}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          onBlur={handleNormalizeBlur}
          placeholder=""
          error={fieldErrors.identifier}
        />

        <PasswordInput
          label="Password"
          required
          autoComplete={entry === "platform" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder=""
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
          {entry === "platform" ? "Sign in to platform" : "Sign in to workspace"}
        </Button>
      </form>

      {entry === "platform" && (
        <section className="mt-6 space-y-2 border-t border-navy/10 pt-5">
          <h2 className="text-sm font-semibold text-navy">Who can sign in here?</h2>
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2 text-sm text-navy/75">
              <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              <span>Platform Administrator</span>
            </li>
          </ul>
          <p className="text-xs text-navy/55">
            Insurance company staff must use Company Login.
          </p>
        </section>
      )}

      {entry === "public" && (
        <>
          <section className="mt-6 space-y-3 border-t border-navy/10 pt-5">
            <h2 className="text-sm font-semibold text-navy">Who can sign in?</h2>
            <ul className="space-y-1.5">
              {[
                "Insurance Company Administrators",
                "Underwriters",
                "Claims Officers",
                "Finance Officers",
                "Customer Service Officers",
              ].map((role) => (
                <li key={role} className="flex items-center gap-2 text-sm text-navy/75">
                  <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span>{role}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-navy/55">
              Customers use the mobile application.
            </p>
          </section>

          <section className="mt-6 space-y-3 border-t border-navy/10 pt-5">
            <ul className="grid gap-2 sm:grid-cols-2">
              {PLATFORM_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-center gap-2 text-xs text-navy/70"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/register/insurer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-page px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <UserPlus className="h-4 w-4 text-primary" />
              Register company
            </Link>
            <Link
              href="/insurer-apply?tab=status"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <ClipboardList className="h-4 w-4 text-primary" />
              Check status
            </Link>
            <p className="pt-1 text-center text-xs text-navy/55">
              Platform staff?{" "}
              <Link
                href="/platform/login"
                className="font-semibold text-primary hover:underline"
              >
                Platform login
              </Link>
            </p>
          </section>
        </>
      )}
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthPageShell
      maxWidth="md"
      hero={<LoginEcosystemHero />}
      headerLabel="Company login"
      showBrandMark={false}
    >
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <LoginForm entry="public" />
      </Suspense>
    </AuthPageShell>
  );
}
