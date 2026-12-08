"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Mail, Phone, Shield, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { isStaffAccount } from "@/app/lib/auth-core";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  PageHeader,
  PasswordInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

export default function ProfilePage() {
  const router = useRouter();
  const {
    currentUser,
    changePassword,
    beginTotpSetup,
    enableTotp,
    disableTotp,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [totpDraft, setTotpDraft] = useState<{
    secret: string;
    otpAuthUri: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disableTotpPassword, setDisableTotpPassword] = useState("");
  const [totpFeedback, setTotpFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const staffEligible = currentUser ? isStaffAccount(currentUser) : false;

  function finishLogout() {
    setConfirmLogout(false);
    logout();
    showToast({ type: "info", title: "Signed out of AcciSure" });
    router.replace("/login");
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const nextErrors: Record<string, string> = {};
    if (!currentPassword) {
      nextErrors.currentPassword = "Current password is required.";
    }
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = changePassword(currentPassword, newPassword);
    if (!result.ok) {
      setFeedback({
        type: "error",
        message: result.error ?? "Unable to update password.",
      });
      return;
    }

    setFeedback({
      type: "success",
      message: result.info ?? "Your password has been updated.",
    });
    showToast({
      type: "success",
      title: "Password updated",
      message: "Your new credentials are active immediately.",
    });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  function handleStartTotpSetup() {
    setTotpFeedback(null);
    const setup = beginTotpSetup();
    if (!setup.ok || !setup.secret || !setup.otpAuthUri) {
      setTotpFeedback({
        type: "error",
        message: setup.error ?? "Unable to start TOTP setup.",
      });
      return;
    }
    setTotpDraft({ secret: setup.secret, otpAuthUri: setup.otpAuthUri });
    setTotpCode("");
  }

  function handleEnableTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpFeedback(null);
    if (!totpDraft) return;
    const res = enableTotp(totpDraft.secret, totpCode);
    if (!res.ok) {
      setTotpFeedback({
        type: "error",
        message: res.error ?? "Unable to enable TOTP.",
      });
      return;
    }
    setTotpDraft(null);
    setTotpCode("");
    setTotpFeedback({
      type: "success",
      message: res.info ?? "Staff TOTP two-factor authentication enabled.",
    });
    showToast({
      type: "success",
      title: "TOTP enabled",
      message: "Your staff account now requires an authenticator code on sign-in.",
    });
  }

  function handleDisableTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpFeedback(null);
    const res = disableTotp(disableTotpPassword);
    if (!res.ok) {
      setTotpFeedback({
        type: "error",
        message: res.error ?? "Unable to disable TOTP.",
      });
      return;
    }
    setDisableTotpPassword("");
    setTotpFeedback({
      type: "success",
      message: res.info ?? "Staff TOTP two-factor authentication disabled.",
    });
    showToast({
      type: "info",
      title: "TOTP disabled",
      message: "Two-factor authentication has been turned off.",
    });
  }

  return (
    <RoleGuard requiredPermission="change:password">
      <AppShell breadcrumbs={[{ label: "Profile & Security" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Account Profile & Security"
            description="Review your verified role assignment and update your account password."
            badge={
              currentUser ? (
                <StatusBadge status={currentUser.status} showDot />
              ) : null
            }
            actions={
              <Button
                type="button"
                variant="danger"
                size="md"
                leftIcon={<LogOut aria-hidden="true" className="size-4" />}
                onClick={() => setConfirmLogout(true)}
              >
                Logout
              </Button>
            }
          />

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Account Summary Card */}
            <section className="rounded-lg border border-border bg-card p-6 lg:col-span-5">
              <div className="flex items-center gap-3.5 border-b border-border pb-4">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-navy text-sm font-bold text-card">
                  {currentUser?.firstName[0]}
                  {currentUser?.lastName[0]}
                </span>
                <div>
                  <h2 className="text-base font-bold text-midnight">
                    {currentUser?.firstName}{" "}
                    {currentUser?.middleName
                      ? `${currentUser.middleName} `
                      : ""}
                    {currentUser?.lastName}
                  </h2>
                  <p className="text-xs font-medium text-navy/70">
                    {currentUser?.roles.join(" · ")}
                  </p>
                </div>
              </div>

              <dl className="mt-5 space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <User className="h-4 w-4 text-primary" />
                    Account ID
                  </dt>
                  <dd className="font-mono font-semibold text-navy">
                    {currentUser?.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <Mail className="h-4 w-4 text-primary" />
                    Email
                  </dt>
                  <dd className="font-semibold text-navy">
                    {currentUser?.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <Phone className="h-4 w-4 text-primary" />
                    Phone
                  </dt>
                  <dd className="font-semibold text-navy">
                    {currentUser?.phone}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Verification
                  </dt>
                  <dd>
                    <StatusBadge
                      status={
                        currentUser?.emailVerified || currentUser?.phoneVerified
                          ? "Verified"
                          : "Pending"
                      }
                      showDot
                    />
                  </dd>
                </div>
              </dl>
            </section>

            {/* Change Password Card */}
            <section
              id="password"
              className="rounded-lg border border-border bg-card p-6 lg:col-span-7"
            >
              <div className="flex items-center gap-2.5 border-b border-border pb-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/12 text-primary">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-midnight">
                    Change Account Password
                  </h2>
                  <p className="text-xs text-navy/65">
                    Use a strong password containing at least 8 characters.
                  </p>
                </div>
              </div>

              {feedback && (
                <div className="mt-4">
                  <AlertBanner
                    type={feedback.type}
                    message={feedback.message}
                    onDismiss={() => setFeedback(null)}
                  />
                </div>
              )}

              <form
                onSubmit={handleChangePassword}
                noValidate
                className="mt-5 space-y-4"
              >
                <PasswordInput
                  label="Current Password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  error={errors.currentPassword}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <PasswordInput
                    label="New Password"
                    required
                    showStrength
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    error={errors.newPassword}
                  />
                  <PasswordInput
                    label="Confirm New Password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={errors.confirmPassword}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <ActionButton intent="save" type="submit" size="md">
                    Update Password
                  </ActionButton>
                </div>
              </form>
            </section>

            {staffEligible && (
              <section
                id="totp"
                className="rounded-lg border border-border bg-card p-6 lg:col-span-12"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/12 text-primary">
                      <Shield className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-midnight">
                        Staff Two-Factor Authentication (TOTP)
                      </h2>
                      <p className="text-xs text-navy/65">
                        Optional authenticator app protection for staff accounts.
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={currentUser?.totpEnabled ? "Active" : "Inactive"}
                    showDot
                  />
                </div>

                {totpFeedback && (
                  <div className="mt-4">
                    <AlertBanner
                      type={totpFeedback.type}
                      message={totpFeedback.message}
                      onDismiss={() => setTotpFeedback(null)}
                    />
                  </div>
                )}

                {currentUser?.totpEnabled ? (
                  <form
                    onSubmit={handleDisableTotp}
                    noValidate
                    className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end"
                  >
                    <PasswordInput
                      label="Current password to disable TOTP"
                      required
                      className="sm:flex-1"
                      value={disableTotpPassword}
                      onChange={(e) => setDisableTotpPassword(e.target.value)}
                      placeholder="Enter current password"
                    />
                    <Button type="submit" variant="outline" size="md">
                      Disable TOTP
                    </Button>
                  </form>
                ) : totpDraft ? (
                  <form onSubmit={handleEnableTotp} noValidate className="mt-5 space-y-4">
                    <div className="rounded-lg border border-navy/10 bg-page p-4 text-xs text-navy/80">
                      <p className="font-semibold text-navy">
                        Add this secret to your authenticator app
                      </p>
                      <p className="mt-1 font-mono font-semibold text-midnight">
                        {totpDraft.secret}
                      </p>
                      <p className="mt-1 break-all font-mono text-[11px] text-navy/65">
                        {totpDraft.otpAuthUri}
                      </p>
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                      <TextInput
                        label="6-digit TOTP Verification Code"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        className="sm:flex-1"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="000000"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          onClick={() => setTotpDraft(null)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="md">
                          Verify &amp; Enable TOTP
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-navy/70">
                      Protect your staff sign-in with a 6-digit time-based one-time
                      passcode (RFC 6238 TOTP).
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      onClick={handleStartTotpSetup}
                    >
                      Configure TOTP
                    </Button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>

        <ConfirmDialog
          open={confirmLogout}
          title="Log out of AcciSure?"
          description="This will end your current portal session."
          confirmLabel="Logout"
          intent="danger"
          onConfirm={finishLogout}
          onCancel={() => setConfirmLogout(false)}
        />
      </AppShell>
    </RoleGuard>
  );
}
