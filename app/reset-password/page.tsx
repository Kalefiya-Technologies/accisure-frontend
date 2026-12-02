"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  LoadingSpinner,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const { pendingEmail, resetPassword } = useAuth();
  const { showToast } = useToast();

  const initialEmail = searchParams.get("email") ?? pendingEmail ?? "";

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Email address is required.";
    if (!code.trim()) nextErrors.code = "Verified recovery code is required.";
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = resetPassword(email, code, newPassword);
    if (!result.ok) {
      setError(result.error ?? "Unable to reset password.");
      return;
    }

    setCompleted(true);
    showToast({
      type: "success",
      title: "Password updated",
      message: "You can now sign in with your new password.",
    });
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
          <LockKeyhole className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-navy">
            Reset Password
          </h2>
          <p className="text-xs text-navy/65">
            Verify your recovery code and choose a strong new password.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {!completed ? (
        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <TextInput
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@accisure.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={fieldErrors.email}
          />

          <TextInput
            label="Verified Recovery Code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="739204"
            helperText="Enter the 6-digit code from the Forgot Password step (demo: 739204)."
            error={fieldErrors.code}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput
              label="New Password"
              required
              showStrength
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              error={fieldErrors.newPassword}
            />
            <PasswordInput
              label="Confirm New Password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              error={fieldErrors.confirmPassword}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Update Password
          </Button>
        </form>
      ) : (
        <div className="mt-6 space-y-4 rounded-2xl border border-success/30 bg-success/8 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <div>
            <h3 className="text-lg font-bold text-navy">
              Password reset complete
            </h3>
            <p className="mt-1 text-xs text-navy/70">
              Your credentials have been securely updated.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
          >
            Sign In with New Password
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="mt-6 border-t border-navy/10 pt-4 text-center text-xs text-navy/65">
        <Link
          href="/forgot-password"
          className="font-semibold text-primary hover:underline"
        >
          Request a new recovery code
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthPageShell
      badge="Secure Credential Reset"
      title="Set a new password for your AcciSure account."
      subtitle="Only requests accompanied by a verified recovery code are permitted to update account credentials."
    >
      <Suspense fallback={<LoadingSpinner label="Loading recovery form..." />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthPageShell>
  );
}
