"use client";

import Link from "next/link";
import { ArrowRight, Clock, MailCheck, ShieldAlert } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { StatusBadge } from "@/app/components/ui";

export default function AccountPendingPage() {
  const { pendingEmail, currentUser } = useAuth();
  const displayEmail = pendingEmail ?? currentUser?.email ?? "your account";

  return (
    <AuthPageShell
      badge="Account Status &middot; Pending"
      title="Your account is pending verification or activation."
      subtitle="To protect policyholder data and claims integrity, pending accounts must complete verification or administrator approval before entering the portal."
    >
      <div className="space-y-5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/20 text-navy">
            <Clock className="h-6 w-6" />
          </span>
          <StatusBadge status="Pending" showDot />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-navy">
            Account Activation Pending
          </h2>
          <p className="text-sm leading-relaxed text-navy/75">
            Access for <strong>{displayEmail}</strong> is currently on hold until
            email verification is completed or an administrator activates your
            account.
          </p>
        </div>

        <div className="rounded-2xl border border-navy/10 bg-page p-4 text-xs leading-relaxed text-navy/75">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-navy">Next recommended step</p>
              <p className="mt-1">
                If you just registered as a Vehicle Owner, complete email
                verification using your 6-digit confirmation code. If an
                administrator recently updated your account, contact support.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/verify-email"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
          >
            <MailCheck className="h-4 w-4" />
            Verify Email Address
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl border border-navy/15 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:bg-page"
          >
            Back to Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </AuthPageShell>
  );
}
