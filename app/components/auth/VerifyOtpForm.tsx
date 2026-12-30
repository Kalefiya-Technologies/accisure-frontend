"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useAuth, type OtpChallengeSummary, type OtpPurpose } from "@/app/context/AuthContext";
import { normalizeAuthIdentifier, normalizeEthiopianPhone } from "@/app/lib/auth-core";
import {
  isBackendAuthConfigured,
  isNestAuthError,
  nestCompleteTotp,
} from "@/app/lib/backend-auth";
import {
  nestConfirmApplicationOtp,
  nestResendApplicationOtp,
  pendingCompanyTrackHref,
  PENDING_APPLICATION_REFERENCE_KEY,
  tenantErrorMessage,
} from "@/app/lib/tenants-api";
import {
  clearBackendMfaChallenge,
  loadBackendMfaChallenge,
} from "@/app/lib/backend-session";
import {
  AlertBanner,
  Button,
  CheckboxField,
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

function secondsUntil(iso?: string, nowMs = 0): number {
  if (!iso || nowMs <= 0) return 0;
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / 1000));
}

export function VerifyOtpForm() {
  const router = useRouter();
  const {
    pendingEmail,
    pendingIdentifier,
    pendingAuthPurpose,
    pendingTotpIdentifier,
    verifyOtp,
    resendOtp,
    cancelTotpLogin,
    establishBackendSession,
    getOtpChallenge,
    getLockoutStatus,
  } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState(
    pendingIdentifier ?? pendingEmail ?? ""
  );
  const [purpose, setPurpose] = useState<OtpPurpose>(
    pendingAuthPurpose ?? "verification"
  );
  const backendVerification =
    isBackendAuthConfigured() && purpose === "verification";
  const [code, setCode] = useState("");
  const [applicationReference, setApplicationReference] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQueryIdentifier =
      params.get("identifier") ?? params.get("email") ?? "";
    if (fromQueryIdentifier) {
      setIdentifier(fromQueryIdentifier);
      setLockedUntil(getLockoutStatus(fromQueryIdentifier).lockedUntil);
    }

    const rawPurpose = params.get("purpose");
    if (
      rawPurpose === "login" ||
      rawPurpose === "recovery" ||
      rawPurpose === "verification"
    ) {
      setPurpose(rawPurpose);
    }

    const fromQueryCode = params.get("code") ?? "";
    const nextPurpose =
      rawPurpose === "login" ||
      rawPurpose === "recovery" ||
      rawPurpose === "verification"
        ? rawPurpose
        : purpose;
    if (
      fromQueryCode &&
      !(isBackendAuthConfigured() && nextPurpose === "verification")
    ) {
      setCode(fromQueryCode);
    }

    const fromQuery = params.get("reference")?.trim() ?? "";
    const stored =
      window.sessionStorage.getItem(PENDING_APPLICATION_REFERENCE_KEY)?.trim() ??
      "";
    const next = fromQuery || stored;
    if (next) {
      setApplicationReference(next);
      window.sessionStorage.setItem(PENDING_APPLICATION_REFERENCE_KEY, next);
    }
    // Read the landing URL once; later identifier edits stay local.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [rememberMe, setRememberMe] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [awaitingTotp, setAwaitingTotp] = useState(Boolean(pendingTotpIdentifier));
  const [backendMfaActive, setBackendMfaActive] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    const challenge = loadBackendMfaChallenge();
    if (!challenge) return;
    setBackendMfaActive(true);
    setAwaitingTotp(true);
    setIdentifier(challenge.email);
    setRememberMe(challenge.rememberMe);
  }, []);

  const startIdentifier = pendingIdentifier ?? pendingEmail ?? "";
  const startPurpose = pendingAuthPurpose ?? "verification";
  const [challenge, setChallenge] = useState<OtpChallengeSummary | null>(() =>
    startIdentifier ? getOtpChallenge(startIdentifier, startPurpose) : null
  );
  const [lockedUntil, setLockedUntil] = useState<string | null>(() =>
    startIdentifier ? getLockoutStatus(startIdentifier).lockedUntil : null
  );
  const [accountState, setAccountState] = useState<
    "Pending" | "Verified" | "Expired" | "Rate Limited" | "Locked" | "Suspended"
  >("Pending");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning" | "info";
    title?: string;
    message: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, []);

  const normalizedPhone = normalizeEthiopianPhone(identifier);
  const activeChallenge =
    challenge ??
    (identifier.trim() ? getOtpChallenge(identifier, purpose) : null);

  const expiresRemaining = backendVerification
    ? 0
    : secondsUntil(activeChallenge?.expiresAt, nowMs);
  const resendRemaining = backendVerification
    ? 0
    : secondsUntil(activeChallenge?.resendAvailableAt, nowMs);
  const lockRemaining = secondsUntil(lockedUntil ?? undefined, nowMs);
  const isLocked = lockRemaining > 0 && !backendVerification;
  const isExpired =
    !backendVerification &&
    nowMs > 0 &&
    Boolean(activeChallenge) &&
    expiresRemaining === 0 &&
    !verified;

  const badgeProps: { status: string; tone?: "success" | "warning" | "error" | "info" | "neutral" } =
    verified
      ? { status: "Verified", tone: "success" }
      : isLocked || accountState === "Locked"
        ? { status: "Locked", tone: "error" }
        : accountState === "Suspended"
          ? { status: "Suspended", tone: "error" }
          : isExpired || accountState === "Expired"
            ? { status: "Expired", tone: "neutral" }
            : accountState === "Rate Limited"
              ? { status: "Rate Limited", tone: "warning" }
              : purpose === "login"
                ? { status: "OTP Sign-In", tone: "info" }
                : { status: "Pending Verification" };

  function handleNormalizeBlur() {
    if (normalizedPhone && identifier.trim() !== normalizedPhone) {
      setIdentifier(normalizedPhone);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsed = normalizeAuthIdentifier(identifier);
    if (!parsed) {
      setFeedback({
        type: "error",
        message: "Enter a valid +251 phone number (e.g. +251911000000) or email address.",
      });
      return;
    }
    setIdentifier(parsed.value);

    if (!/^\d{6}$/.test(code.trim())) {
      setFeedback({
        type: "error",
        message: "Please enter the 6-digit OTP code.",
      });
      return;
    }

    if (isBackendAuthConfigured() && purpose === "verification") {
      try {
        const result = await nestConfirmApplicationOtp(parsed.value, code.trim());
        const reference =
          result.reference ??
          (typeof window !== "undefined"
            ? window.sessionStorage.getItem(PENDING_APPLICATION_REFERENCE_KEY)
            : null) ??
          applicationReference;
        if (reference) {
          setApplicationReference(reference);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(
              PENDING_APPLICATION_REFERENCE_KEY,
              reference
            );
          }
        }
        setVerified(true);
        setAccountState("Verified");
        setFeedback({
          type: "success",
          message: reference
            ? `Email verified. Your application reference is ${reference}.`
            : "Official company email verified.",
        });
        showToast({
          type: "success",
          title: "Email verified",
          message: reference
            ? `Save application ${reference}. Use it with this email to track status.`
            : "Official company email verified.",
        });
      } catch (error) {
        setFeedback({
          type: "error",
          title: "Invalid OTP",
          message: tenantErrorMessage(error, "Verification failed."),
        });
      }
      return;
    }

    const result = verifyOtp(parsed.value, code.trim(), purpose, rememberMe);
    if (result.otpChallenge) {
      setChallenge(result.otpChallenge);
    }

    if (!result.ok) {
      if (result.requiresTotp) {
        setAwaitingTotp(true);
        setFeedback({
          type: "info",
          title: "Staff two-factor authentication required",
          message: result.info ?? "Enter the 6-digit TOTP code from your authenticator app.",
        });
        return;
      }
      if (result.accountState === "Locked") {
        setLockedUntil(result.lockedUntil ?? null);
        setAccountState("Locked");
        setFeedback({
          type: "error",
          title: `Account locked (${result.lockDurationMinutes ?? 15} minutes)`,
          message: result.error ?? "Too many unsuccessful verification attempts.",
        });
        return;
      }
      if (result.accountState === "Suspended") {
        setAccountState("Suspended");
        setFeedback({
          type: "error",
          title: "Account suspended",
          message: result.error ?? "This account has been suspended.",
        });
        return;
      }
      if (result.otpChallenge?.status === "expired") {
        setAccountState("Expired");
        setFeedback({
          type: "error",
          title: "OTP expired",
          message: result.error ?? "This OTP has expired. Request a new code.",
        });
        return;
      }

      setFeedback({
        type: "error",
        title: "Invalid OTP",
        message: result.error ?? "Verification failed.",
      });
      return;
    }

    if (purpose === "login") {
      showToast({
        type: "success",
        title: "Signed in to AcciSure",
        message: "OTP authentication verified.",
      });
      router.push(result.redirectTo ?? "/dashboard");
      return;
    }

    setVerified(true);
    setAccountState("Verified");
    setFeedback({
      type: "success",
      message: result.info ?? "OTP verified successfully.",
    });
    showToast({
      type: "success",
      title: "Account verified",
      message: "Your account is active. You can now sign in.",
    });
  }

  async function handleVerifyTotp(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!/^\d{6}$/.test(totpCode.trim())) {
      setFeedback({
        type: "error",
        message: "Enter the 6-digit code from your authenticator app.",
      });
      return;
    }

    const backendChallenge = loadBackendMfaChallenge();
    if (backendChallenge || backendMfaActive) {
      if (!backendChallenge) {
        setFeedback({
          type: "error",
          title: "MFA session expired",
          message: "Sign in again to receive a new authenticator challenge.",
        });
        setAwaitingTotp(false);
        setBackendMfaActive(false);
        return;
      }

      try {
        const tokens = await nestCompleteTotp(
          backendChallenge.portal,
          backendChallenge.mfaToken,
          totpCode.trim()
        );
        const result = establishBackendSession(
          tokens,
          backendChallenge.email,
          backendChallenge.rememberMe || rememberMe
        );
        if (!result.ok) {
          setFeedback({
            type: "error",
            message: result.error ?? "Unable to establish session.",
          });
          return;
        }
        setBackendMfaActive(false);
        showToast({
          type: "success",
          title: "Signed in to AcciSure",
          message: "Two-factor authentication verified.",
        });
        router.push(result.redirectTo ?? "/dashboard");
      } catch (error) {
        if (isNestAuthError(error)) {
          if (error.code === "AUTH_ACCOUNT_LOCKED" || error.status === 423) {
            clearBackendMfaChallenge();
            setAwaitingTotp(false);
            setBackendMfaActive(false);
            setAccountState("Locked");
            setLockedUntil(
              typeof error.details?.lockedUntil === "string"
                ? error.details.lockedUntil
                : null
            );
          }
          setFeedback({
            type: "error",
            title: "Invalid TOTP code",
            message: error.message,
          });
          return;
        }
        setFeedback({
          type: "error",
          message: "Unable to reach the authentication service.",
        });
      }
      return;
    }

    setFeedback({
      type: "error",
      title: "Sign in required",
      message: "Start again from the login page to verify with the AcciSure API.",
    });
    setAwaitingTotp(false);
  }

  async function handleResend() {
    setFeedback(null);
    const parsed = normalizeAuthIdentifier(identifier);
    if (!parsed) {
      setFeedback({
        type: "error",
        message: "Enter your registered +251 phone number or email address before resending.",
      });
      return;
    }
    setIdentifier(parsed.value);

    if (isBackendAuthConfigured() && purpose === "verification") {
      try {
        await nestResendApplicationOtp(parsed.value);
        setCode("");
        setFeedback({
          type: "info",
          title: "OTP sent",
          message: "A new 6-digit code was emailed. Check Gmail, including spam.",
        });
      } catch (error) {
        setFeedback({
          type: "error",
          title: "Unable to resend OTP",
          message: tenantErrorMessage(error, "Unable to resend OTP."),
        });
      }
      return;
    }

    const result = resendOtp(parsed.value, purpose);
    if (result.otpChallenge) {
      setChallenge(result.otpChallenge);
    }

    if (!result.ok) {
      if (result.accountState === "Locked") {
        setLockedUntil(result.lockedUntil ?? null);
        setAccountState("Locked");
      } else if (result.accountState === "Suspended") {
        setAccountState("Suspended");
      } else if (result.otpChallenge?.status === "rate-limited") {
        setAccountState("Rate Limited");
      }
      setFeedback({
        type: result.otpChallenge?.status === "rate-limited" ? "warning" : "error",
        title:
          result.otpChallenge?.status === "rate-limited"
            ? "Resend cooldown active"
            : "Unable to resend OTP",
        message: result.error ?? "Unable to resend OTP.",
      });
      return;
    }

    setAccountState("Pending");
    if (result.recoveryCode) {
      setCode(result.recoveryCode);
    }
    setFeedback({
      type: "info",
      title: "OTP sent",
      message: result.info ?? "A fresh OTP code has been sent.",
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg ${
              verified
                ? "bg-success/12 text-success"
                : "bg-primary/10 text-primary"
            }`}
          >
            {verified ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Smartphone className="h-5 w-5" />
            )}
          </span>
          <div>
            <h1 className="font-display text-3xl tracking-tight text-navy">
              {purpose === "login" ? "Sign in with OTP" : "Verify OTP"}
            </h1>
            <p className="text-sm text-navy/65">
              {purpose === "verification"
                ? "Enter the 6-digit code emailed to the official company address. The application reference is assigned by the system — do not type one yourself."
                : "Enter the 6-digit one-time passcode sent to your +251 phone or email."}
            </p>
          </div>
        </div>
        <StatusBadge
          status={badgeProps.status}
          tone={badgeProps.tone}
          showDot
        />
      </div>

      {isLocked && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Account locked (15-minute lockout)"
            message={`Too many unsuccessful authentication attempts. Try again in ${formatCountdown(lockRemaining)}.`}
          />
        </div>
      )}

      {feedback && (
        <div className="mt-5">
          <AlertBanner
            type={feedback.type}
            title={feedback.title}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        </div>
      )}

      {awaitingTotp ? (
        <form onSubmit={handleVerifyTotp} noValidate className="mt-6 space-y-4">
          <div className="rounded-lg border border-primary/20 bg-primary/6 p-4 text-xs leading-relaxed text-navy/80">
            <p className="font-semibold text-navy">Staff two-factor authentication (TOTP)</p>
            <p className="mt-1">
              Enter the 6-digit time-based code from your authenticator app for{" "}
              <strong>{pendingTotpIdentifier ?? identifier}</strong>.
            </p>
          </div>

          <TextInput
            label="Authenticator TOTP Code"
            required
            inputMode="numeric"
            maxLength={6}
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            placeholder="000000"
            leftIcon={<KeyRound className="h-4 w-4" />}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                cancelTotpLogin();
                setAwaitingTotp(false);
                setTotpCode("");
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
      ) : !verified ? (
        <>
          <div className="mt-5 rounded-lg border border-primary/20 bg-primary/6 p-4 text-xs leading-relaxed text-navy/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-navy">OTP Challenge Status</p>
              {activeChallenge && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-navy">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  {expiresRemaining > 0
                    ? `Expires in ${formatCountdown(expiresRemaining)}`
                    : "Expired"}
                </span>
              )}
            </div>
            <p className="mt-1">
              OTP expiry and resend eligibility are controlled by the authentication
              service. Ethiopian numbers are normalized to <code>+251</code> format.
            </p>
          </div>

          <form onSubmit={handleVerify} noValidate className="mt-6 space-y-4">
            <TextInput
              label="Phone Number (+251) or Email"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onBlur={handleNormalizeBlur}
              placeholder="+251911000000 or you@example.com"
              helperText={
                normalizedPhone
                  ? `Normalized Ethiopian phone: ${normalizedPhone}`
                  : "Enter 09XXXXXXXX, +2519XXXXXXXX, or your registered email."
              }
            />

            <TextInput
              label="6-digit OTP Code"
              required
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 6-digit OTP"
              maxLength={6}
              helperText={
                activeChallenge
                  ? `Remaining resends: ${activeChallenge.remainingResends}`
                  : undefined
              }
            />

            {purpose === "login" && (
              <CheckboxField
                checked={rememberMe}
                onChange={setRememberMe}
                label="Remember me on this device"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isLocked || resendRemaining > 0}
                onClick={handleResend}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                {resendRemaining > 0
                  ? `Resend OTP (${resendRemaining}s)`
                  : "Resend OTP"}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isLocked}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {purpose === "login" ? "Verify & Sign In" : "Verify OTP"}
              </Button>
            </div>
          </form>
        </>
      ) : (
        <div className="mt-6 space-y-5 rounded-lg border border-success/30 bg-success/8 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-navy">
              {applicationReference
                ? "Application email verified"
                : "Your account is verified"}
            </h2>
            <p className="mt-1 text-sm text-navy/70">
              {applicationReference ? (
                <>
                  System application reference{" "}
                  <strong>{applicationReference}</strong> for{" "}
                  <strong>{identifier}</strong>. Save this code. Platform review
                  comes next; you cannot invent or type a reference.
                </>
              ) : (
                <>
                  You can now sign in with <strong>{identifier}</strong>.
                </>
              )}
            </p>
          </div>
          {applicationReference ? (
            <Link
              href={pendingCompanyTrackHref({
                reference: applicationReference,
                email: identifier,
              })}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              Track application status
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              Continue to sign in
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      <div className="mt-6 border-t border-navy/10 pt-4 text-center text-xs text-navy/65">
        Back to{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          sign in
        </Link>
      </div>
    </>
  );
}
