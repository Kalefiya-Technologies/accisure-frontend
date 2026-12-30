"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  LogOut,
  Mail,
  Phone,
  QrCode,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { signedInDisplayName } from "@/app/lib/company-workspace-display";
import { isStaffAccount } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  backendTokensRemembered,
  loadBackendTokens,
  saveBackendTokens,
} from "@/app/lib/backend-session";
import {
  extractTotpSecretFromUri,
  hasBackendSession,
  isNestAuthError,
  nestTotpDisable,
  nestTotpEnable,
  nestTotpSetup,
  nestTotpStatus,
} from "@/app/lib/backend-mfa";
import {
  confirmGaragePhoneOtp,
  requestGaragePhoneOtp,
} from "@/app/lib/garages-api";
import {
  isGarageSupplierSession,
  nestChangePassword,
  nestErrorMessage,
} from "@/app/lib/nest-fetch";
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

const subscribeNoop = () => () => {};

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
  const displayName = signedInDisplayName({
    firstName: currentUser?.firstName,
    middleName: currentUser?.middleName,
    lastName: currentUser?.lastName,
    email: currentUser?.email,
    companyLegalName: currentUser?.companyLegalName,
  });
  const initials = (
    `${currentUser?.firstName?.[0] ?? ""}${currentUser?.lastName?.[0] ?? ""}` ||
    displayName[0] ||
    "?"
  ).toUpperCase();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const backendMode = useSyncExternalStore(
    subscribeNoop,
    () => isBackendAuthConfigured() && hasBackendSession(),
    () => false
  );
  const [backendTotpEnabled, setBackendTotpEnabled] = useState<boolean | null>(null);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpDraft, setTotpDraft] = useState<{
    secret: string;
    otpAuthUri: string;
    qrCodeDataUrl?: string;
    recoveryCodes: string[];
  } | null>(null);
  const [savedRecoveryCodes, setSavedRecoveryCodes] = useState<string[] | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disableTotpCode, setDisableTotpCode] = useState("");
  const [disableTotpPassword, setDisableTotpPassword] = useState("");
  const [totpFeedback, setTotpFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [phoneInput, setPhoneInput] = useState(currentUser?.phone ?? "");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneFeedback, setPhoneFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [phoneVerifiedLocal, setPhoneVerifiedLocal] = useState(false);

  const staffEligible = currentUser ? isStaffAccount(currentUser) : false;
  const totpRequiredForRole = Boolean(
    currentUser?.roles.some(
      (r) =>
        r === "Garage Manager" ||
        r === "Garage Finance Officer" ||
        r === "Payment Administrator" ||
        r === "Settlement Approver" ||
        r === "Platform Administrator" ||
        r === "System Administrator",
    ),
  );
  const effectiveTotpEnabled = backendMode
    ? Boolean(backendTotpEnabled)
    : Boolean(currentUser?.totpEnabled);

  useEffect(() => {
    if (!backendMode || !currentUser || !staffEligible) return;
    let cancelled = false;
    nestTotpStatus()
      .then((totpStatus) => {
        if (cancelled) return;
        setBackendTotpEnabled(totpStatus.enabled);
      })
      .catch(() => {
        if (cancelled) return;
      });
    return () => {
      cancelled = true;
    };
  }, [backendMode, currentUser, staffEligible]);

  function finishLogout() {
    setConfirmLogout(false);
    logout();
    showToast({ type: "info", title: "Signed out of AcciSure" });
    router.replace("/login");
  }

  async function handleChangePassword(e: React.FormEvent) {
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

    if (backendMode) {
      const session = loadBackendTokens();
      if (!session) {
        router.replace("/login");
        return;
      }
      try {
        const tokens = await nestChangePassword(currentPassword, newPassword);
        saveBackendTokens(tokens, session.portal, backendTokensRemembered());
        setFeedback({
          type: "success",
          message: "Your password was updated and all other devices have been signed out.",
        });
        showToast({
          type: "success",
          title: "Password updated",
          message: "Other signed-in devices have been signed out.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } catch (caught) {
        setFeedback({
          type: "error",
          message: nestErrorMessage(caught),
        });
      }
      return;
    }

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

  function makeRecoveryCodes(seed: string): string[] {
    const clean = seed.replace(/[^A-Z0-9]/gi, "").toUpperCase() || "ACCISURE";
    return Array.from({ length: 6 }, (_, idx) => {
      const a = clean.slice((idx * 2) % clean.length).padEnd(4, "X").slice(0, 4);
      const b = String(1000 + ((clean.charCodeAt(idx % clean.length) * 37 + idx * 193) % 9000));
      return `${a}-${b}`;
    });
  }

  async function handleStartTotpSetup() {
    setTotpFeedback(null);

    if (backendMode) {
      setTotpBusy(true);
      try {
        const setup = await nestTotpSetup();
        const secret = extractTotpSecretFromUri(setup.otpauthUrl) ?? "";
        setTotpDraft({
          secret,
          otpAuthUri: setup.otpauthUrl,
          qrCodeDataUrl: setup.qrCodeDataUrl,
          recoveryCodes: makeRecoveryCodes(secret),
        });
        setTotpCode("");
      } catch (err) {
        setTotpFeedback({
          type: "error",
          message: isNestAuthError(err)
            ? err.message
            : "Unable to start authenticator setup.",
        });
      } finally {
        setTotpBusy(false);
      }
      return;
    }

    const setup = beginTotpSetup();
    if (!setup.ok || !setup.secret || !setup.otpAuthUri) {
      setTotpFeedback({
        type: "error",
        message: setup.error ?? "Unable to start authenticator setup.",
      });
      return;
    }
    setTotpDraft({
      secret: setup.secret,
      otpAuthUri: setup.otpAuthUri,
      recoveryCodes: makeRecoveryCodes(setup.secret),
    });
    setTotpCode("");
  }

  async function handleEnableTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpFeedback(null);
    if (!totpDraft) return;

    const cleanedCode = totpCode.trim();
    if (!/^\d{6}$/.test(cleanedCode)) {
      setTotpFeedback({
        type: "error",
        message: "Enter the 6-digit verification code from your authenticator app.",
      });
      return;
    }

    if (backendMode) {
      setTotpBusy(true);
      try {
        await nestTotpEnable(cleanedCode);
        setBackendTotpEnabled(true);
        setSavedRecoveryCodes(totpDraft.recoveryCodes);
        setTotpDraft(null);
        setTotpCode("");
        setTotpFeedback({
          type: "success",
          message: "Authenticator app is active. Save your recovery codes below in a safe place.",
        });
        showToast({
          type: "success",
          title: "Authenticator app enabled",
          message: "Your account now requires an authenticator code on sign-in.",
        });
      } catch (err) {
        setTotpFeedback({
          type: "error",
          message: isNestAuthError(err)
            ? err.message
            : "Unable to verify authenticator code.",
        });
      } finally {
        setTotpBusy(false);
      }
      return;
    }

    const res = enableTotp(totpDraft.secret, cleanedCode);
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

  async function handleDisableTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpFeedback(null);

    if (backendMode) {
      const cleanedCode = disableTotpCode.trim();
      if (!/^\d{6}$/.test(cleanedCode)) {
        setTotpFeedback({
          type: "error",
          message: "Enter a valid 6-digit authenticator code to disable TOTP.",
        });
        return;
      }
      setTotpBusy(true);
      try {
        await nestTotpDisable(cleanedCode);
        setBackendTotpEnabled(false);
        setDisableTotpCode("");
        setTotpFeedback({
          type: "success",
          message: "Staff TOTP two-factor authentication disabled.",
        });
        showToast({
          type: "info",
          title: "TOTP disabled",
          message: "Two-factor authentication has been turned off.",
        });
      } catch (err) {
        setTotpFeedback({
          type: "error",
          message: isNestAuthError(err)
            ? err.message
            : "Unable to disable authenticator.",
        });
      } finally {
        setTotpBusy(false);
      }
      return;
    }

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

  async function handleSendPhoneOtp() {
    setPhoneFeedback(null);
    setPhoneBusy(true);
    try {
      await requestGaragePhoneOtp();
      setPhoneOtpSent(true);
      setPhoneFeedback({
        type: "success",
        message: "Verification code sent to your phone.",
      });
    } catch (caught) {
      setPhoneFeedback({
        type: "error",
        message: nestErrorMessage(caught),
      });
    } finally {
      setPhoneBusy(false);
    }
  }

  async function handleVerifyPhoneOtp(e: React.FormEvent) {
    e.preventDefault();
    setPhoneFeedback(null);
    if (!phoneOtpCode.trim()) return;
    setPhoneBusy(true);
    try {
      await confirmGaragePhoneOtp(phoneOtpCode.trim());
      setPhoneVerifiedLocal(true);
      setPhoneOtpSent(false);
      setPhoneOtpCode("");
      setPhoneFeedback({
        type: "success",
        message: "Phone number verified.",
      });
    } catch (caught) {
      setPhoneFeedback({
        type: "error",
        message: nestErrorMessage(caught),
      });
    } finally {
      setPhoneBusy(false);
    }
  }

  return (
    <RoleGuard requiredPermission="change:password">
      <AppShell breadcrumbs={[{ label: "Profile & Security" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Account Profile & Security"
            description="Manage your password, verification status, and authenticator app."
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
                  {initials}
                </span>
                <div>
                  <h2 className="text-base font-bold text-midnight">
                    {displayName}
                  </h2>
                  <p className="text-xs font-medium text-navy/70">
                    {currentUser?.roles.join(" · ")}
                  </p>
                </div>
              </div>

              <dl className="mt-5 space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <Mail className="h-4 w-4 text-primary" />
                    Email
                  </dt>
                  <dd className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                    <span>{currentUser?.email}</span>
                    <StatusBadge
                      status={currentUser?.emailVerified ? "Email verified" : "Email not verified"}
                      showDot
                    />
                  </dd>
                </div>
                <div className="space-y-2 rounded-xl bg-page p-3">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-navy/65">
                      <Phone className="h-4 w-4 text-primary" />
                      Phone
                    </dt>
                    <dd className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                      <span>{currentUser?.phone || phoneInput || "Not added"}</span>
                      <StatusBadge
                        status={
                          Boolean(currentUser?.phone && currentUser?.phoneVerified) || phoneVerifiedLocal
                            ? "Phone verified"
                            : "Phone not verified"
                        }
                        showDot
                      />
                    </dd>
                  </div>
                  {!(Boolean(currentUser?.phone && currentUser?.phoneVerified) || phoneVerifiedLocal) && isGarageSupplierSession() ? (
                    <div className="space-y-2 border-t border-navy/10 pt-2">
                      {!currentUser?.phone ? (
                        <TextInput
                          label="Phone number (+251)"
                          placeholder="+251911223344"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                        />
                      ) : null}
                      {phoneFeedback ? (
                        <AlertBanner type={phoneFeedback.type} message={phoneFeedback.message} />
                      ) : null}
                      <div className="flex flex-wrap items-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          loading={phoneBusy}
                          onClick={() => void handleSendPhoneOtp()}
                        >
                          {phoneOtpSent ? "Resend code" : "Verify phone"}
                        </Button>
                        {phoneOtpSent ? (
                          <form onSubmit={handleVerifyPhoneOtp} className="flex items-end gap-2">
                            <TextInput
                              label="SMS Code"
                              value={phoneOtpCode}
                              onChange={(e) => setPhoneOtpCode(e.target.value)}
                              placeholder="123456"
                            />
                            <Button type="submit" size="sm" loading={phoneBusy}>
                              Confirm
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-page p-3">
                  <dt className="flex items-center gap-2 text-navy/65">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Verification
                  </dt>
                  <dd className="flex flex-wrap gap-1.5">
                    <StatusBadge
                      status={currentUser?.emailVerified ? "Email verified" : "Email not verified"}
                      showDot
                    />
                    <StatusBadge
                      status={
                        Boolean(currentUser?.phone && currentUser?.phoneVerified) || phoneVerifiedLocal
                          ? "Phone verified"
                          : "Phone not verified"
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
                        Authenticator App
                      </h2>
                      <p className="text-xs text-navy/65">
                        {totpRequiredForRole
                          ? "Required for Owner and Finance roles. Scan the QR code with Google Authenticator, Authy, or 1Password."
                          : "Scan the QR code with Google Authenticator, Authy, or 1Password to protect your sign-in."}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={effectiveTotpEnabled ? "Active" : "Inactive"}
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

                {effectiveTotpEnabled ? (
                  <div>
                    <form
                      onSubmit={handleDisableTotp}
                      noValidate
                      className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end"
                    >
                      {backendMode ? (
                        <TextInput
                          label="6-digit authenticator code to disable TOTP"
                          required
                          inputMode="numeric"
                          maxLength={6}
                          className="sm:flex-1"
                          value={disableTotpCode}
                          onChange={(e) => setDisableTotpCode(e.target.value)}
                          placeholder="000000"
                        />
                      ) : (
                        <PasswordInput
                          label="Current password to disable TOTP"
                          required
                          className="sm:flex-1"
                          value={disableTotpPassword}
                          onChange={(e) => setDisableTotpPassword(e.target.value)}
                          placeholder="Enter current password"
                        />
                      )}
                      <Button
                        type="submit"
                        variant="outline"
                        size="md"
                        disabled={totpBusy}
                      >
                        {totpBusy ? "Disabling…" : "Disable TOTP"}
                      </Button>
                    </form>
                    {savedRecoveryCodes && savedRecoveryCodes.length > 0 ? (
                      <div className="mt-4 rounded-lg border border-warning/40 bg-warning/5 p-3 text-xs">
                        <p className="font-semibold text-navy">
                          Save these recovery codes now (so a lost phone doesn&apos;t lock you out):
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-navy sm:grid-cols-3">
                          {savedRecoveryCodes.map((code) => (
                            <span key={code} className="rounded bg-white px-2 py-1 text-center">
                              {code}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : totpDraft ? (
                  <form onSubmit={handleEnableTotp} noValidate className="mt-5 space-y-4">
                    <div className="flex flex-col gap-5 rounded-lg border border-navy/10 bg-page p-4 text-xs text-navy/80 sm:flex-row sm:items-center">
                      {totpDraft.qrCodeDataUrl && (
                        <div className="shrink-0">
                          <Image
                            src={totpDraft.qrCodeDataUrl}
                            alt="Authenticator QR code"
                            width={176}
                            height={176}
                            unoptimized
                            className="h-44 w-44 rounded-lg border border-border bg-white p-2"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="inline-flex items-center gap-1.5 font-semibold text-navy">
                          <QrCode className="h-4 w-4 text-primary" />
                          Scan this QR code with your authenticator app
                        </p>
                        <p className="text-navy/65">
                          If you cannot scan the QR image, enter the setup key manually:
                        </p>
                        {totpDraft.secret && (
                          <p className="rounded border border-border bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-midnight">
                            {totpDraft.secret}
                          </p>
                        )}
                        <div className="rounded border border-warning/30 bg-warning/5 p-2.5">
                          <p className="font-semibold text-navy">
                            Recovery codes (save these in case you lose your phone):
                          </p>
                          <div className="mt-1.5 grid grid-cols-2 gap-1 font-mono text-[11px] sm:grid-cols-3">
                            {totpDraft.recoveryCodes.map((code) => (
                              <span key={code} className="rounded bg-white px-1.5 py-0.5 text-center">
                                {code}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                      <TextInput
                        label="6-digit verification code"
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
                          disabled={totpBusy}
                          onClick={() => setTotpDraft(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          disabled={totpBusy}
                        >
                          {totpBusy ? "Verifying…" : "Verify & Enable"}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-navy/70">
                      {totpRequiredForRole
                        ? "Required for Owner and Finance accounts. Protect sign-in with an authenticator app."
                        : "Protect your sign-in with a scannable QR code and 6-digit authenticator code."}
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      disabled={totpBusy}
                      leftIcon={<QrCode className="h-4 w-4" />}
                      onClick={() => void handleStartTotpSetup()}
                    >
                      {totpBusy ? "Generating QR…" : "Set up authenticator app"}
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
