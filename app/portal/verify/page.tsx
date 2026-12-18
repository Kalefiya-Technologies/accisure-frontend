"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PageLoader,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  resendCustomerOtp,
  verifyCustomerEmail,
  verifyCustomerPhone,
  type PortalVerificationState,
} from "@/app/lib/portal-api";

function CustomerVerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [emailCode, setEmailCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [state, setState] = useState<PortalVerificationState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitChannel(channel: "email" | "phone") {
    setError(null);
    setBusy(true);
    try {
      const normalized = email.trim().toLowerCase();
      const result =
        channel === "email"
          ? await verifyCustomerEmail({ email: normalized, otpCode: emailCode.trim() })
          : await verifyCustomerPhone({ email: normalized, otpCode: phoneCode.trim() });
      setState(result);
      showToast({
        type: "success",
        title: result.active ? "Account activated" : "Code verified",
        message: result.active
          ? "Both channels verified. You can sign in now."
          : "Verify the remaining channel to activate your account.",
      });
      if (result.active) {
        router.push("/portal/login");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function resend(channel: "email" | "phone") {
    setError(null);
    setBusy(true);
    try {
      await resendCustomerOtp({ email: email.trim().toLowerCase(), channel });
      showToast({
        type: "info",
        title: "Code resent",
        message: `Requested a new ${channel} verification code.`,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not resend code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/portal/login" backLabel="Back to Sign In">
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Vehicle Owner Verification
          </p>
          <h1 className="font-display text-2xl text-navy">Verify Email & Phone</h1>
          <p className="text-sm text-navy/65">
            Enter both 6-digit codes to activate your customer portal account.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}
        {state ? (
          <AlertBanner
            type={state.active ? "success" : "info"}
            message={`Email: ${state.emailVerified ? "Verified" : "Pending"} · Phone: ${state.phoneVerified ? "Verified" : "Pending"}`}
          />
        ) : null}

        <TextInput
          label="Registered email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <div className="space-y-2 rounded-lg border border-border p-3">
          <TextInput
            label="Email OTP code"
            value={emailCode}
            onChange={(event) => setEmailCode(event.target.value)}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={() => void submitChannel("email")}
            >
              Verify email
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void resend("email")}
            >
              Resend email OTP
            </Button>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <TextInput
            label="Phone OTP code"
            value={phoneCode}
            onChange={(event) => setPhoneCode(event.target.value)}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={() => void submitChannel("phone")}
            >
              Verify phone
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void resend("phone")}
            >
              Resend phone OTP
            </Button>
          </div>
        </div>

        <p className="text-center text-xs text-navy/65">
          Already verified?{" "}
          <Link href="/portal/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}

export default function CustomerPortalVerifyPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading verification..." />}>
      <CustomerVerifyContent />
    </Suspense>
  );
}
