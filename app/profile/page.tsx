"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Fingerprint,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Plus,
  QrCode,
  Shield,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { isStaffAccount } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  extractTotpSecretFromUri,
  hasBackendSession,
  isNestAuthError,
  nestDeletePasskey,
  nestListPasskeys,
  nestPasskeyRegisterOptions,
  nestPasskeyRegisterVerify,
  nestTotpDisable,
  nestTotpEnable,
  nestTotpSetup,
  nestTotpStatus,
  type PasskeyCredentialSummary,
} from "@/app/lib/backend-mfa";
import {
  formatPasskeyError,
  isPasskeySupported,
  startPasskeyRegistration,
} from "@/app/lib/webauthn-browser";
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
  const passkeySupported = useSyncExternalStore(
    subscribeNoop,
    isPasskeySupported,
    () => false
  );
  const [backendTotpEnabled, setBackendTotpEnabled] = useState<boolean | null>(null);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpDraft, setTotpDraft] = useState<{
    secret: string;
    otpAuthUri: string;
    qrCodeDataUrl?: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disableTotpCode, setDisableTotpCode] = useState("");
  const [disableTotpPassword, setDisableTotpPassword] = useState("");
  const [totpFeedback, setTotpFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [passkeys, setPasskeys] = useState<PasskeyCredentialSummary[] | null>(null);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [removingPasskeyId, setRemovingPasskeyId] = useState<string | null>(null);
  const [passkeyFeedback, setPasskeyFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const staffEligible = currentUser ? isStaffAccount(currentUser) : false;
  const effectiveTotpEnabled = backendMode
    ? Boolean(backendTotpEnabled)
    : Boolean(currentUser?.totpEnabled);

  useEffect(() => {
    if (!backendMode || !currentUser) return;
    let cancelled = false;
    Promise.all([
      nestListPasskeys(),
      staffEligible ? nestTotpStatus() : Promise.resolve(null),
    ])
      .then(([creds, totpStatus]) => {
        if (cancelled) return;
        setPasskeys(creds);
        if (totpStatus) {
          setBackendTotpEnabled(totpStatus.enabled);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setPasskeys([]);
        const message = isNestAuthError(err)
          ? err.message
          : "Unable to load security settings from server.";
        setPasskeyFeedback({ type: "error", message });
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
        message: setup.error ?? "Unable to start TOTP setup.",
      });
      return;
    }
    setTotpDraft({ secret: setup.secret, otpAuthUri: setup.otpAuthUri });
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
        setTotpDraft(null);
        setTotpCode("");
        setTotpFeedback({
          type: "success",
          message: "Authenticator app (TOTP) two-factor authentication is enabled.",
        });
        showToast({
          type: "success",
          title: "TOTP enabled",
          message: "Your staff account now requires an authenticator code on sign-in.",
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

  async function handleRegisterPasskey() {
    setPasskeyFeedback(null);
    if (!backendMode) {
      setPasskeyFeedback({
        type: "error",
        message: "Sign in against the backend API to register a passkey.",
      });
      return;
    }
    if (!passkeySupported) {
      setPasskeyFeedback({
        type: "error",
        message: "Passkeys are not supported in this browser or context.",
      });
      return;
    }

    setPasskeyBusy(true);
    try {
      const options = await nestPasskeyRegisterOptions();
      const responsePayload = await startPasskeyRegistration(options);
      await nestPasskeyRegisterVerify(responsePayload);
      const updated = await nestListPasskeys();
      setPasskeys(updated);
      setPasskeyFeedback({
        type: "success",
        message: "Passkey registered. You can now use it to sign in.",
      });
      showToast({
        type: "success",
        title: "Passkey registered",
        message: "Your device passkey is active for sign-in.",
      });
    } catch (err) {
      const message = isNestAuthError(err)
        ? err.message
        : formatPasskeyError(err, "Unable to register passkey.");
      setPasskeyFeedback({ type: "error", message });
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleRemovePasskey(id: string) {
    setPasskeyFeedback(null);
    setRemovingPasskeyId(id);
    try {
      await nestDeletePasskey(id);
      setPasskeys((prev) => (prev ? prev.filter((item) => item.id !== id) : prev));
      setPasskeyFeedback({
        type: "success",
        message: "Passkey removed from your account.",
      });
      showToast({
        type: "info",
        title: "Passkey removed",
      });
    } catch (err) {
      setPasskeyFeedback({
        type: "error",
        message: isNestAuthError(err)
          ? err.message
          : "Unable to remove passkey.",
      });
    } finally {
      setRemovingPasskeyId(null);
    }
  }

  return (
    <RoleGuard requiredPermission="change:password">
      <AppShell breadcrumbs={[{ label: "Profile & Security" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Account Profile & Security"
            description="Review your verified role assignment and manage your password, authenticator QR code, and passkeys."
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
                    {currentUser?.phone || "—"}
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
                        Authenticator App (TOTP QR Code)
                      </h2>
                      <p className="text-xs text-navy/65">
                        Scan the QR code with Google Authenticator, Authy, or 1Password to protect staff sign-in.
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
                        <p className="break-all font-mono text-[11px] text-navy/60">
                          {totpDraft.otpAuthUri}
                        </p>
                      </div>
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
                          {totpBusy ? "Verifying…" : "Verify & Enable TOTP"}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-navy/70">
                      Protect your staff sign-in with a scannable QR code and 6-digit authenticator code (RFC 6238 TOTP).
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      disabled={totpBusy}
                      leftIcon={<QrCode className="h-4 w-4" />}
                      onClick={() => void handleStartTotpSetup()}
                    >
                      {totpBusy ? "Generating QR…" : "Configure TOTP QR"}
                    </Button>
                  </div>
                )}
              </section>
            )}

            {/* Passkeys (WebAuthn) Card */}
            <section
              id="passkeys"
              className="rounded-lg border border-border bg-card p-6 lg:col-span-12"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/12 text-primary">
                    <Fingerprint className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-midnight">
                      Passkeys (WebAuthn)
                    </h2>
                    <p className="text-xs text-navy/65">
                      Sign in passwordlessly using Windows Hello, Touch ID, Face ID, or a hardware security key.
                    </p>
                  </div>
                </div>
                <StatusBadge
                  status={
                    passkeys && passkeys.length > 0
                      ? `${passkeys.length} Active`
                      : "None"
                  }
                  tone={passkeys && passkeys.length > 0 ? "success" : "neutral"}
                  showDot
                />
              </div>

              {passkeyFeedback && (
                <div className="mt-4">
                  <AlertBanner
                    type={passkeyFeedback.type}
                    message={passkeyFeedback.message}
                    onDismiss={() => setPasskeyFeedback(null)}
                  />
                </div>
              )}

              {!passkeySupported && (
                <div className="mt-4">
                  <AlertBanner
                    type="info"
                    message="Passkeys require a WebAuthn-compatible browser on a trusted HTTPS localhost origin."
                  />
                </div>
              )}

              <div className="mt-5 space-y-4">
                {backendMode && passkeys === null ? (
                  <p className="text-xs text-navy/65">Loading registered passkeys…</p>
                ) : !passkeys || passkeys.length === 0 ? (
                  <p className="text-xs text-navy/70">
                    No passkeys are registered on this account yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border bg-page">
                    {passkeys.map((cred) => (
                      <li
                        key={cred.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-midnight">
                              {cred.deviceType === "multiDevice"
                                ? "Synced Passkey"
                                : "Device Passkey"}
                            </span>
                            {cred.backedUp && (
                              <StatusBadge status="Backed up" tone="info" />
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-navy/60">
                            ID: {cred.credentialId.slice(0, 18)}… · Added{" "}
                            {new Date(cred.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={removingPasskeyId === cred.id}
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => void handleRemovePasskey(cred.id)}
                        >
                          {removingPasskeyId === cred.id ? "Removing…" : "Remove"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={!backendMode || !passkeySupported || passkeyBusy}
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => void handleRegisterPasskey()}
                  >
                    {passkeyBusy ? "Waiting for device…" : "Register a Passkey"}
                  </Button>
                </div>
              </div>
            </section>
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
