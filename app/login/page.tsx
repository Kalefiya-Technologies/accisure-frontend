"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  ClipboardList,
  KeyRound,
  Mail,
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

    const openedPlatform = result.redirectTo === "/platform";
    if (entry === "public" && openedPlatform) {
      logout();
      setFormError("This page is for insurer and vehicle owner accounts.");
      return;
    }
    if (entry === "platform" && !openedPlatform) {
      logout();
      setFormError("This entry is only for the Platform Administrator.");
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
            {entry === "platform"
              ? "Platform Administrator"
              : "Access your AcciSure Workspace"}
          </h1>
          <p className="text-sm leading-relaxed text-navy/65">
            {entry === "platform"
              ? "AcciSure manages insurance companies as its customers. This entry is only for Platform Administrators and does not open a company workspace."
              : "Use your approved company account to open your insurer workspace. From here your team can manage policies, claims, surveyors, garages, branches, settlements and reporting inside your own tenant environment."}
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
          placeholder={entry === "platform" ? "name@organization.com" : "company@insurer.com"}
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
          {entry === "platform" ? "Sign in" : "Sign in"}
        </Button>
      </form>

      {entry === "public" && (
        <>
          <section className="mt-6 border-t border-navy/10 pt-5">
            <h2 className="text-sm font-semibold text-navy">What your workspace includes</h2>
            <p className="mt-1 text-xs leading-relaxed text-navy/60">
              After approval, company staff work inside a dedicated AcciSure
              tenant with governance and operational modules designed for insurers.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {PLATFORM_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2 text-sm text-navy/75"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6 space-y-3 border-t border-navy/10 pt-5">
            <h2 className="text-sm font-semibold text-navy">New insurance company?</h2>
            <p className="text-sm leading-relaxed text-navy/65">
              Register the company first, verify the official email, submit
              licensing documents for review, then activate your workspace after
              approval. You can also check an existing application status at any
              time.
            </p>
            <Link
              href="/register/insurer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-page px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <UserPlus className="h-4 w-4 text-primary" />
              Register an insurance company
            </Link>
            <Link
              href="/insurer-apply?tab=status"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <ClipboardList className="h-4 w-4 text-primary" />
              Check application status
            </Link>
            <p className="text-xs text-navy/55">
              Vehicle owners use a separate personal registration page.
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
      headerLabel="Workspace sign in"
    >
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <LoginForm />
      </Suspense>
    </AuthPageShell>
  );
}
