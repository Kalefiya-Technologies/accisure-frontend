"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ClipboardList,
  Fingerprint,
  KeyRound,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  normalizeAuthIdentifier,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import {
  AUTH_SERVICE_UNAVAILABLE_MESSAGE,
  isBackendAuthConfigured,
  isNestAuthError,
  nestLogin,
  type AuthPortal,
  type TokenPair,
} from "@/app/lib/backend-auth";
import {
  nestPasskeyAuthenticateOptions,
  nestPasskeyAuthenticateVerify,
} from "@/app/lib/backend-mfa";
import {
  formatPasskeyError,
  isPasskeySupported,
  startPasskeyAuthentication,
} from "@/app/lib/webauthn-browser";
import {
  pendingCompanyTrackHref,
  readPendingCompanyRegistration,
} from "@/app/lib/tenants-api";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { LoginEcosystemHero } from "@/app/components/auth/LoginEcosystemHero";
import {
  AlertBanner,
  Button,
  CheckboxField,
  PasswordInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

/** Real company workspace roles that sign in here. */
const COMPANY_SIGN_IN_ROLES = [
  "Insurance Officer",
  "Underwriter",
  "Payment Administrator",
  "Customer Service",
  "Garage Manager",
  "Surveyor",
  "Claims Fraud Investigator",
  "Settlement Approver",
  "Management",
] as const;

const subscribeNoop = () => () => {};

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LoginForm({ entry = "public" }: { entry?: "public" | "platform" }) {
  const router = useRouter();
  const {
    logout,
    getLockoutStatus,
    rememberedEmail,
    establishBackendSession,
    beginBackendTotpChallenge,
  } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState(rememberedEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [submitting, setSubmitting] = useState(false);
  const [passkeySubmitting, setPasskeySubmitting] = useState(false);
  const passkeySupported = useSyncExternalStore(
    subscribeNoop,
    isPasskeySupported,
    () => false
  );

  const [accountState, setAccountState] = useState<
    "Locked" | "Suspended" | "Pending" | "Unavailable" | null
  >(null);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const state = new URLSearchParams(window.location.search).get("state");
    if (state !== "suspended") return;
    setAccountState("Suspended");
    setFormError(
      "This account has been suspended. Contact platform support for help."
    );
  }, []);
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [statusHref, setStatusHref] = useState("/insurer-apply?tab=status");

  useEffect(() => {
    setStatusHref(pendingCompanyTrackHref(readPendingCompanyRegistration()));
  }, []);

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
      nextFieldErrors.identifier = "Email or phone is required.";
    } else if (!parsed) {
      nextFieldErrors.identifier = "Enter a valid email address or Ethiopian phone number.";
    }

    if (!password) {
      nextFieldErrors.password = "Password is required.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0 || !parsed) return;

    setIdentifier(parsed.value);
    void completeSignIn(parsed.value, password);
  }

  function finalizeBackendSignIn(tokens: TokenPair, nextIdentifier: string) {
    const result = establishBackendSession(tokens, nextIdentifier, rememberMe);
    if (!result.ok) {
      setFormError(result.error ?? "Unable to establish session.");
      return;
    }

    const openedPlatform = result.redirectTo === "/platform";
    if (entry === "public" && openedPlatform) {
      logout();
      setFormError("This portal is for company accounts only.");
      return;
    }
    if (entry === "platform" && !openedPlatform) {
      logout();
      setFormError("This portal is for platform administrators only.");
      return;
    }

    showToast({
      type: "success",
      title: "Signed in",
      message: "Welcome back.",
    });
    router.push(result.redirectTo ?? "/dashboard");
  }

  function handleNestAuthError(error: unknown, fallbackMessage: string) {
    if (isNestAuthError(error)) {
      if (error.code === "AUTH_ACCOUNT_LOCKED" || error.status === 423) {
        setAccountState("Locked");
        const until =
          typeof error.details?.lockedUntil === "string"
            ? error.details.lockedUntil
            : null;
        setLockedUntil(until);
        setFormError(error.message);
        return;
      }
      if (error.code === "AUTH_ACCOUNT_SUSPENDED") {
        setAccountState("Suspended");
        setFormError(error.message);
        return;
      }
      if (error.code === "AUTH_ACCOUNT_PENDING") {
        setAccountState("Pending");
        setFormError(error.message);
        return;
      }
      if (error.code === "AUTH_FORBIDDEN_PORTAL") {
        setFormError(
          entry === "platform"
            ? "This portal is for platform administrators only."
            : "This portal is for company accounts only."
        );
        return;
      }
      if (
        error.code === "AUTH_SERVICE_UNAVAILABLE" ||
        error.code === "NETWORK" ||
        error.message === AUTH_SERVICE_UNAVAILABLE_MESSAGE
      ) {
        setAccountState("Unavailable");
        setFormError(error.message);
        return;
      }
      setFormError(error.message);
      return;
    }
    setFormError(fallbackMessage);
  }

  async function completeSignIn(nextIdentifier: string, nextPassword: string) {
    if (!isBackendAuthConfigured()) {
      setFormError(
        "Authentication API is disabled. Set NEXT_PUBLIC_USE_NEST_API=true to enable sign-in."
      );
      return;
    }

    setSubmitting(true);
    const portal: AuthPortal = entry === "platform" ? "PLATFORM" : "COMPANY";
    try {
      const outcome = await nestLogin(portal, nextIdentifier, nextPassword);
      if (outcome.kind === "mfa") {
        const mfa = beginBackendTotpChallenge({
          mfaToken: outcome.mfaToken,
          portal,
          email: nextIdentifier,
          rememberMe,
        });
        router.push(mfa.redirectTo ?? "/verify-otp");
        return;
      }

      finalizeBackendSignIn(outcome.tokens, nextIdentifier);
    } catch (error) {
      handleNestAuthError(error, "Unable to reach the authentication service.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasskeySignIn() {
    setFormError(null);
    setAccountState(null);
    setFieldErrors({});

    if (!isBackendAuthConfigured()) {
      setFormError(
        "Authentication API is disabled. Set NEXT_PUBLIC_USE_NEST_API=true to enable sign-in."
      );
      return;
    }

    setPasskeySubmitting(true);
    const portal: AuthPortal = entry === "platform" ? "PLATFORM" : "COMPANY";
    try {
      const { options, challengeId } = await nestPasskeyAuthenticateOptions();
      const responsePayload = await startPasskeyAuthentication(options);
      const { tokens, email } = await nestPasskeyAuthenticateVerify({
        challengeId,
        portal,
        response: responsePayload,
      });
      finalizeBackendSignIn(tokens, email);
    } catch (error) {
      if (isNestAuthError(error)) {
        handleNestAuthError(error, "Unable to sign in with passkey.");
      } else if ((error as { name?: unknown } | null)?.name === "NotAllowedError") {
        setFormError(
          "Passkey sign-in was cancelled. No passkey yet? Sign in with your password, then add one under Profile → Passkeys."
        );
      } else {
        setFormError(formatPasskeyError(error, "Unable to sign in with passkey."));
      }
    } finally {
      setPasskeySubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan">
            {entry === "platform" ? "Platform" : "Company"}
          </p>
          <h1 className="font-display text-3xl tracking-tight text-navy">
            {entry === "platform" ? "Platform sign in" : "Sign in"}
          </h1>
          <p className="text-sm text-navy/65">
            {entry === "platform"
              ? "Sign in to manage company onboarding and platform settings."
              : "Sign in to manage your company's policies, claims, and repairs."}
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
            title="Account locked"
            message={`Too many unsuccessful attempts. Try again in ${formatCountdown(lockRemainingSeconds)}.`}
          />
        </div>
      )}

      {!isLocked && formError && (
        <div className="mt-5 space-y-3">
          <AlertBanner
            type="error"
            title={
              accountState === "Suspended"
                ? "Account suspended"
                : accountState === "Locked"
                  ? "Account locked"
                  : accountState === "Pending"
                    ? "Sign in is not open yet"
                    : accountState === "Unavailable"
                      ? "Sign in temporarily unavailable"
                      : "Unable to sign in"
            }
            message={
              accountState === "Pending"
                ? "This email is invited but not activated. Open the activation page from the invitation email, enter the 6-digit code from that email, and set a password. Sign in only after that."
                : formError
            }
            onDismiss={() => setFormError(null)}
          />
          {accountState === "Pending" ? (
            <Link
              href="/invite/accept"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy"
            >
              Open activation page
            </Link>
          ) : null}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <TextInput
          label="Email or phone"
          type="text"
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
          disabled={isLocked || submitting || passkeySubmitting}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          {submitting ? "Signing in…" : "Sign in"}
        </Button>

        {passkeySupported && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            disabled={isLocked || submitting || passkeySubmitting}
            leftIcon={<Fingerprint className="h-4 w-4" />}
            onClick={() => void handlePasskeySignIn()}
          >
            {passkeySubmitting ? "Waiting for passkey…" : "Sign in with Passkey"}
          </Button>
        )}
      </form>

      {entry === "public" && (
        <>
          <section className="mt-5 space-y-2.5 border-t border-navy/10 pt-4">
            <h2 className="text-sm font-semibold text-navy">Who can sign in?</h2>
            <ul className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
              {COMPANY_SIGN_IN_ROLES.map((role) => (
                <li key={role} className="flex items-center gap-2 text-sm text-navy/75">
                  <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span>{role}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-navy/55">
              Customers use the mobile app.
            </p>
          </section>

          <section className="mt-4 space-y-2 border-t border-navy/10 pt-4">
            <Link
              href="/invite/accept"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <KeyRound className="h-4 w-4 text-primary" />
              I have an invitation email
            </Link>
            <Link
              href="/register/insurer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-page px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <UserPlus className="h-4 w-4 text-primary" />
              Register your company
            </Link>
            <Link
              href={statusHref}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
            >
              <ClipboardList className="h-4 w-4 text-primary" />
              Check application status
            </Link>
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
      showBrandMark
      backHref="/"
      backLabel="Back to Home"
    >
      <LoginForm entry="public" />
    </AuthPageShell>
  );
}
