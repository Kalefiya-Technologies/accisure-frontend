"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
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
  useToast,
} from "@/app/components/ui";

const PERMISSION_GROUP_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  customer: "Customers",
  vehicle: "Vehicles",
  policy: "Policies",
  premium: "Premiums",
  accident: "Accidents",
  claim: "Claims",
  assessment: "Assessments",
  investigation: "Investigations",
  garage: "Garages",
  repair: "Repairs",
  quotation: "Quotations",
  payment: "Payments",
  notification: "Notifications",
  report: "Reports",
  user: "Users",
  role: "Roles",
  audit: "Audit",
  profile: "Profile",
  view: "Legacy view",
  create: "Legacy create",
  review: "Legacy review",
  manage: "Legacy manage",
  change: "Legacy change",
};

function groupEffectivePermissions(permissions: string[]) {
  const groups = new Map<string, string[]>();

  for (const permission of [...permissions].sort()) {
    const domain = permission.split(":")[0] || "other";
    const label = PERMISSION_GROUP_LABELS[domain] ?? domain;
    const existing = groups.get(label) ?? [];
    existing.push(permission);
    groups.set(label, existing);
  }

  return [...groups.entries()];
}

export default function ProfilePage() {
  const router = useRouter();
  const { currentUser, effectivePermissions, changePassword, logout } =
    useAuth();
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

  const permissionGroups = useMemo(
    () => groupEffectivePermissions(effectivePermissions),
    [effectivePermissions]
  );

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
                        currentUser?.emailVerified ? "Verified" : "Pending"
                      }
                      showDot
                    />
                  </dd>
                </div>
                <div className="space-y-3 rounded-lg border border-border bg-page p-3">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-sm font-semibold text-midnight">
                      Effective permissions
                    </dt>
                    <span className="rounded-md bg-card px-2 py-0.5 text-xs font-semibold text-navy">
                      {effectivePermissions.length}
                    </span>
                  </div>
                  <dd className="max-h-64 space-y-3 overflow-y-auto pr-1">
                    {permissionGroups.length === 0 ? (
                      <p className="text-xs text-navy/65">
                        No permissions assigned to this account.
                      </p>
                    ) : (
                      permissionGroups.map(([group, permissions]) => (
                        <div key={group} className="space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-navy/55">
                            {group}
                          </p>
                          <ul className="space-y-1">
                            {permissions.map((permission) => (
                              <li
                                key={permission}
                                className="rounded-md border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-midnight"
                              >
                                {permission}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-border pt-4">
                <p className="text-xs text-navy/65">
                  End your current Assurance Portal session on this device.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  className="mt-3 w-full text-error hover:bg-error/10"
                  leftIcon={<LogOut aria-hidden="true" className="size-4" />}
                  onClick={() => setConfirmLogout(true)}
                >
                  Logout
                </Button>
              </div>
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
