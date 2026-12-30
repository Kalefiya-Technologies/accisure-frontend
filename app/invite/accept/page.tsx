"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PageLoader,
  PasswordInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { normalizeInviteToken, normalizeOtpCode } from "@/app/lib/invite-token";
import {
  nestActivateAccount,
  nestRequestInviteOtp,
  tenantErrorMessage,
} from "@/app/lib/tenants-api";

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { acceptInvitedAccount } = useAuth();
  const { lookupInvitationByToken, acceptInvite } = usePlatformOnboarding();
  const { showToast } = useToast();

  const initialToken = normalizeInviteToken(searchParams.get("token") ?? "");
  const [tokenInput, setTokenInput] = useState(initialToken);

  const invitation = useMemo(
    () => lookupInvitationByToken(tokenInput),
    [lookupInvitationByToken, tokenInput]
  );

  const [firstName, setFirstName] = useState(
    () => invitation?.recipientName.split(" ")[0] ?? ""
  );
  const [lastName, setLastName] = useState(
    () => invitation?.recipientName.split(" ").slice(1).join(" ") ?? ""
  );
  const [phone, setPhone] = useState(() => invitation?.phone ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const backendConfigured = isBackendAuthConfigured();
  const [acceptedDone, setAcceptedDone] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(id);
  }, []);

  const isExpired =
    invitation != null &&
    (invitation.status === "Expired" || (nowMs > 0 && nowMs >= Date.parse(invitation.expiresAt)));

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (backendConfigured) {
      const inviteToken = normalizeInviteToken(tokenInput);
      const code = normalizeOtpCode(otpCode);
      if (inviteToken.length < 20) {
        setError("Paste the invitation token from your email.");
        return;
      }
      if (code.length < 6) {
        setError("Enter the 6-digit email OTP from your invitation.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      try {
        await nestActivateAccount({
          inviteToken,
          otpCode: code,
          password,
        });
        setAcceptedDone(true);
        showToast({
          type: "success",
          title: "Invitation accepted",
          message: "Your company administrator account is active. Sign in on the company login page.",
        });
      } catch (activateError) {
        const message = tenantErrorMessage(activateError, "Unable to activate invitation.");
        setError(
          /expired/i.test(message)
            ? `${message} Request a new one-time code below.`
            : message
        );
      }
      return;
    }

    if (!invitation) {
      setError("Invalid or superseded invitation token.");
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setError("First name and last name are required.");
      return;
    }

    const normalizedPhone = normalizeEthiopianPhone(phone || invitation.phone);
    if (!normalizedPhone) {
      setError("Enter a valid Ethiopian phone number in +251 format.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    // Validate expiry & invitation status BEFORE creating auth account
    if (invitation.status === "Accepted") {
      setError("This invitation has already been accepted.");
      return;
    }
    if (invitation.status === "Revoked") {
      setError("This invitation has been revoked by an administrator.");
      return;
    }
    if (isExpired) {
      // Triggers persistence of Expired event in context
      acceptInvite(tokenInput, "EXPIRED_CHECK", `${firstName} ${lastName}`);
      setError("This invitation has expired. Ask a System Administrator to resend it.");
      return;
    }

    const accountRes = acceptInvitedAccount({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: invitation.email,
      phone: normalizedPhone,
      password,
      role: invitation.role,
      insurerId: invitation.insurerId,
    });

    if (!accountRes.ok || !accountRes.accountId) {
      setError(accountRes.error ?? "Unable to activate invited account.");
      return;
    }

    const inviteRes = acceptInvite(
      tokenInput,
      accountRes.accountId,
      `${firstName.trim()} ${lastName.trim()}`
    );
    if (!inviteRes.ok) {
      setError(inviteRes.error);
      return;
    }

    setAcceptedDone(true);
    showToast({
      type: "success",
      title: "Invitation accepted",
      message: `Your ${invitation.role} account for ${invitation.insurerName} is active.`,
    });
  }

  return (
    <AuthPageShell maxWidth="md">
      <div className="space-y-1">
        <h1 className="font-display text-3xl tracking-tight text-navy">
          {backendConfigured ? "Activate your account" : "Demo account activation"}
        </h1>
        <p className="text-sm text-navy/65">
          {backendConfigured
            ? "Use the one-time code from the invitation email, then set a password. Company sign-in stays blocked until this page succeeds."
            : "Simulated invitation activation for AcciSure demos. No real email was sent — use the demo invitation link or paste the token below."}
        </p>
      </div>
      {backendConfigured ? (
        <AlertBanner
          type="info"
          title="Email invitation"
          message="The invitation email includes the activation link and a 6-digit code. Enter that code and a new password here. If the code is missing, request a new one on this page."
        />
      ) : (
      <AlertBanner
        type="info"
        title="Demo mode"
        message="Completing this form activates a fictional local account only."
      />
      )}

      <div className="mt-5 space-y-4">
        <TextInput
          label="Invitation Token"
          value={tokenInput}
          onChange={(e) => {
            setTokenInput(e.target.value);
            setError(null);
          }}
          placeholder="Paste the token from the invitation email"
          leftIcon={<KeyRound className="h-4 w-4" />}
        />

        {backendConfigured ? null : !tokenInput.trim() ? (
          <AlertBanner
            type="info"
            message="Open the invitation link shared by your System Administrator or paste the token above."
          />
        ) : !invitation ? (
          <AlertBanner
            type="error"
            title="Invitation Not Found"
            message="This token is invalid or was invalidated when an administrator resent the invitation."
          />
        ) : (
          <div className="rounded-2xl border border-navy/12 bg-page p-4 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-navy">{invitation.insurerName}</span>
              <StatusBadge
                status={
                  isExpired
                    ? "Expired"
                    : invitation.status === "Accepted"
                      ? "Activated"
                      : invitation.status
                }
                showDot
              />
            </div>
            <p className="text-navy/75">
              Email: <span className="font-semibold text-midnight">{invitation.email}</span> · Role:{" "}
              <span className="font-semibold text-midnight">{invitation.role}</span>
            </p>
            <p className="font-mono text-[11px] text-navy/60">
              Expires: {invitation.expiresAt.replace("T", " ").slice(0, 16)} UTC
            </p>
          </div>
        )}

        {acceptedDone ? (
          <div className="space-y-4">
            <AlertBanner
              type="success"
              title="Account Activated"
              message={
                backendConfigured
                  ? "Invitation acceptance recorded. You can now sign in on the company login page."
                  : `Invitation acceptance recorded. You can now sign in with ${invitation?.email}.`
              }
            />
            <Button
              variant="primary"
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => router.push("/login")}
            >
              Continue to Sign In
            </Button>
          </div>
        ) : backendConfigured ||
          (invitation && !isExpired && (invitation.status === "Pending" || invitation.status === "Resent")) ? (
          <form onSubmit={handleAccept} className="space-y-4">
            {error && <AlertBanner type="error" message={error} />}

            {backendConfigured ? (
              <>
              <TextInput
                label="Email OTP"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit code"
                helperText="Use the 6-digit code from the invitation email. Request a new one if you no longer have it."
              />
              {otpNotice ? (
                <AlertBanner type="info" message={otpNotice} />
              ) : null}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                loading={sendingOtp}
                onClick={() => {
                  void (async () => {
                    setError(null);
                    setOtpNotice(null);
                    if (normalizeInviteToken(tokenInput).length < 20) {
                      setError("Paste the invitation token from your email.");
                      return;
                    }
                    setSendingOtp(true);
                    try {
                      await nestRequestInviteOtp(tokenInput);
                      setOtpNotice(
                        "A new one-time code was sent to the invited email address."
                      );
                    } catch (otpError) {
                      setError(
                        tenantErrorMessage(
                          otpError,
                          "Unable to send a new one-time code."
                        )
                      );
                    } finally {
                      setSendingOtp(false);
                    }
                  })();
                }}
              >
                Send a new one-time code
              </Button>
              </>
            ) : (
              <>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="First Name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder={invitation?.recipientName.split(" ")[0]}
              />
              <TextInput
                label="Last Name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder={invitation?.recipientName.split(" ").slice(1).join(" ")}
              />
            </div>

            <TextInput
              label="Phone (+251)"
              type="tel"
              required
              value={phone || invitation?.phone || ""}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+251911000000"
            />
              </>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <PasswordInput
                label="Create Password"
                required
                showStrength
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordInput
                label="Confirm Password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Accept Invitation &amp; Activate Account
            </Button>
          </form>
        ) : invitation ? (
          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-navy">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              This invitation is currently <strong>{isExpired ? "Expired" : invitation.status}</strong> and cannot be accepted. Contact a System Administrator to resend or issue a new invitation.
            </span>
          </div>
        ) : null}

        <p className="text-center text-xs text-navy/65">
          Already activated?{" "}
          <Link href="/login" className="font-semibold text-primary underline">
            Sign in to AcciSure
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AcceptInvitationContent />
    </Suspense>
  );
}
