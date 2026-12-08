"use client";

import Link from "next/link";
import { ArrowRight, Clock, MailCheck, ShieldAlert } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { StatusBadge } from "@/app/components/ui";

export default function AccountPendingPage() {
  const { pendingEmail, pendingIdentifier, currentUser } = useAuth();
  const displayIdentifier =
    pendingIdentifier ?? pendingEmail ?? currentUser?.phone ?? currentUser?.email ?? "your account";

  return (
    <AuthPageShell maxWidth="sm">
      <div className="space-y-5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-warning/20 text-navy">
            <Clock className="h-6 w-6" />
          </span>
          <StatusBadge status="Pending" showDot />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl tracking-tight text-navy">
            Account activation pending
          </h1>
          <p className="text-sm leading-relaxed text-navy/75">
            Access for <strong>{displayIdentifier}</strong> is on hold until your
            OTP verification is completed or an administrator activates your account.
          </p>
        </div>

        <div className="rounded-lg border border-navy/10 bg-page p-4 text-xs leading-relaxed text-navy/75">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-navy">What to do next</p>
              <p className="mt-1">
                If you just registered, complete OTP verification using the 6-digit
                code sent to your +251 phone or email. If an administrator recently
                updated your account status, contact support.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/verify-otp"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
          >
            <MailCheck className="h-4 w-4" />
            Verify OTP
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:bg-page"
          >
            Back to sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </AuthPageShell>
  );
}
