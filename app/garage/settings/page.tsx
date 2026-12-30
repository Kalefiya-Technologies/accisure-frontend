"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertBanner,
  Button,
  PageHeader,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  confirmGarageEmailOtp,
  confirmGaragePhoneOtp,
  createGarageUser,
  formatEnumLabel,
  listGarageAuditLogs,
  listGarageLoginHistory,
  listGarageUsers,
  requestGarageEmailOtp,
  requestGaragePhoneOtp,
  updateGarageNotificationPreferences,
  updateGarageUser,
  type NestGarageAuditLog,
  type NestGarageUser,
  type NestLoginHistoryRow,
} from "@/app/lib/garages-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  readGarageSupplier,
  subscribeWorkflow,
  syncGarageSupplierFromServer,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

export default function GarageSettingsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const supplier = useSupplier();
  const isOwner = hasPermission("garage:users:manage");
  const [users, setUsers] = useState<NestGarageUser[]>([]);
  const [loginHistory, setLoginHistory] = useState<NestLoginHistoryRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<NestGarageAuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [prefsDraft, setPrefsDraft] = useState<{ inApp: boolean; email: boolean; sms: boolean } | null>(null);
  const [newUser, setNewUser] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    role: "GARAGE_TENDER_OFFICER",
  });
  const [busy, setBusy] = useState<string | null>(null);

  const prefs = prefsDraft ?? supplier?.notificationPreferences ?? {
    inApp: true,
    email: true,
    sms: false,
  };

  async function refreshOwnerData() {
    if (!isOwner) return;
    try {
      const [u, l, a] = await Promise.all([
        listGarageUsers(),
        listGarageLoginHistory(),
        listGarageAuditLogs(),
      ]);
      setUsers(u);
      setLoginHistory(l);
      setAuditLogs(a);
    } catch (caught) {
      setError(nestErrorMessage(caught));
    }
  }

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    void Promise.all([
      listGarageUsers(),
      listGarageLoginHistory(),
      listGarageAuditLogs(),
    ])
      .then(([u, l, a]) => {
        if (!active) return;
        setUsers(u);
        setLoginHistory(l);
        setAuditLogs(a);
      })
      .catch((caught) => {
        if (active) setError(nestErrorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, [isOwner]);

  async function onCreateUser(event: FormEvent) {
    event.preventDefault();
    setBusy("createUser");
    try {
      await createGarageUser(newUser);
      setNewUser({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        password: "",
        role: "GARAGE_TENDER_OFFICER",
      });
      await refreshOwnerData();
      showToast({ type: "success", title: "Garage user added", message: newUser.email });
    } catch (caught) {
      showToast({ type: "error", title: "Could not add user", message: nestErrorMessage(caught) });
    } finally {
      setBusy(null);
    }
  }

  async function onToggleStatus(user: NestGarageUser) {
    setBusy(user.id);
    try {
      await updateGarageUser(user.id, {
        status: user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
      });
      await refreshOwnerData();
      showToast({ type: "success", title: "User updated", message: user.email });
    } catch (caught) {
      showToast({ type: "error", title: "Update failed", message: nestErrorMessage(caught) });
    } finally {
      setBusy(null);
    }
  }

  async function onSavePrefs() {
    setBusy("prefs");
    try {
      await updateGarageNotificationPreferences(prefs);
      setPrefsDraft(null);
      await syncGarageSupplierFromServer();
      showToast({ type: "success", title: "Preferences saved", message: "Notification channels updated." });
    } catch (caught) {
      showToast({ type: "error", title: "Save failed", message: nestErrorMessage(caught) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <GarageGuard requiredPermission="garage:view" breadcrumbs={[{ label: "Account Settings" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Account Settings & Security"
          description="Verify your email and phone, manage authorized garage staff, notification preferences, login history, and audit activity."
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        <section className={`${panel} grid gap-4 p-5 sm:grid-cols-2`}>
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-navy">Email verification</h2>
            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busy === "emailReq"}
                onClick={async () => {
                  setBusy("emailReq");
                  try {
                    await requestGarageEmailOtp();
                    showToast({ type: "success", title: "OTP sent", message: "Check your email inbox." });
                  } catch (caught) {
                    showToast({ type: "error", title: "Request failed", message: nestErrorMessage(caught) });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Send email code
              </Button>
              <TextInput
                label="Verification code"
                value={emailCode}
                onChange={(event) => setEmailCode(event.target.value)}
              />
              <Button
                type="button"
                size="sm"
                loading={busy === "emailVerify"}
                onClick={async () => {
                  setBusy("emailVerify");
                  try {
                    await confirmGarageEmailOtp(emailCode);
                    setEmailCode("");
                    showToast({ type: "success", title: "Email verified", message: "Verified on your account." });
                  } catch (caught) {
                    showToast({ type: "error", title: "Verification failed", message: nestErrorMessage(caught) });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Verify email
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-navy">Phone verification</h2>
            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busy === "phoneReq"}
                onClick={async () => {
                  setBusy("phoneReq");
                  try {
                    const res = await requestGaragePhoneOtp();
                    showToast({
                      type: res.smsDelivered ? "success" : "warning",
                      title: res.smsDelivered ? "SMS code sent" : "Code generated (SMS gateway unavailable)",
                      message: res.smsDelivered
                        ? "Check your phone SMS messages."
                        : "SMS delivery is not currently active in this environment.",
                    });
                  } catch (caught) {
                    showToast({ type: "error", title: "Request failed", message: nestErrorMessage(caught) });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Send phone code
              </Button>
              <TextInput
                label="SMS code"
                value={phoneCode}
                onChange={(event) => setPhoneCode(event.target.value)}
              />
              <Button
                type="button"
                size="sm"
                loading={busy === "phoneVerify"}
                onClick={async () => {
                  setBusy("phoneVerify");
                  try {
                    await confirmGaragePhoneOtp(phoneCode);
                    setPhoneCode("");
                    showToast({ type: "success", title: "Phone verified", message: "Verified on your account." });
                  } catch (caught) {
                    showToast({ type: "error", title: "Verification failed", message: nestErrorMessage(caught) });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Verify phone
              </Button>
            </div>
          </div>

          <div className="border-t border-navy/10 pt-3 sm:col-span-2">
            <Link
              href="/change-password"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Change password &amp; manage account security →
            </Link>
          </div>
        </section>

        {isOwner ? (
          <>
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Notification Preferences</h2>
              <div className="flex flex-wrap gap-4 text-sm text-navy">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prefs.inApp}
                    onChange={(event) => setPrefsDraft({ ...prefs, inApp: event.target.checked })}
                  />
                  In-app notifications
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prefs.email}
                    onChange={(event) => setPrefsDraft({ ...prefs, email: event.target.checked })}
                  />
                  Email notifications
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prefs.sms}
                    onChange={(event) => setPrefsDraft({ ...prefs, sms: event.target.checked })}
                  />
                  SMS notifications
                </label>
              </div>
              <Button type="button" size="sm" loading={busy === "prefs"} onClick={() => void onSavePrefs()}>
                Save preferences
              </Button>
            </section>

            <section className={`${panel} space-y-4 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Authorized Garage Users</h2>
              <ul className="space-y-2 text-xs">
                {users.map((user) => (
                  <li
                    key={user.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy/10 p-3"
                  >
                    <div>
                      <p className="font-semibold text-navy">
                        {user.firstName} {user.lastName} ({user.email})
                      </p>
                      <p className="text-navy/65">
                        {user.phone} · Role: {user.roles.map(formatEnumLabel).join(", ")} · Email{" "}
                        {user.emailVerifiedAt ? "verified" : "unverified"} · Phone{" "}
                        {user.phoneVerifiedAt ? "verified" : "unverified"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={formatEnumLabel(user.status)} showDot />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={busy === user.id}
                        onClick={() => void onToggleStatus(user)}
                      >
                        {user.status === "ACTIVE" ? "Suspend" : "Activate"}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>

              <form onSubmit={onCreateUser} className="grid gap-3 border-t border-navy/10 pt-3 sm:grid-cols-3">
                <TextInput
                  label="First name"
                  value={newUser.firstName}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, firstName: event.target.value }))}
                  required
                />
                <TextInput
                  label="Last name"
                  value={newUser.lastName}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, lastName: event.target.value }))}
                  required
                />
                <SelectDropdown
                  label="Role"
                  value={newUser.role}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, role: event.target.value }))}
                  options={[
                    { value: "GARAGE_TENDER_OFFICER", label: "Garage Tender Officer" },
                    { value: "GARAGE_OPERATIONS_OFFICER", label: "Garage Operations Officer" },
                    { value: "GARAGE_FINANCE_OFFICER", label: "Garage Finance Officer" },
                    { value: "GARAGE_MANAGER", label: "Garage Owner / Admin" },
                  ]}
                />
                <TextInput
                  label="Email"
                  type="email"
                  value={newUser.email}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, email: event.target.value }))}
                  required
                />
                <TextInput
                  label="Phone"
                  value={newUser.phone}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, phone: event.target.value }))}
                  required
                />
                <TextInput
                  label="Temporary password"
                  type="password"
                  value={newUser.password}
                  onChange={(event) => setNewUser((prev) => ({ ...prev, password: event.target.value }))}
                  required
                />
                <div className="sm:col-span-3">
                  <Button type="submit" size="sm" loading={busy === "createUser"}>
                    Add garage user
                  </Button>
                </div>
              </form>
            </section>

            <section className={`${panel} space-y-2 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Login History</h2>
              {loginHistory.length === 0 ? (
                <p className="text-xs text-navy/60">No successful logins recorded yet.</p>
              ) : (
                <ul className="space-y-1 text-xs text-navy/75">
                  {loginHistory.map((row) => (
                    <li key={row.id}>
                      {new Date(row.createdAt).toLocaleString()} — {row.email} ({row.ip || "local"})
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`${panel} space-y-2 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Supplier Audit Trail</h2>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-navy/60">No audit entries yet.</p>
              ) : (
                <ul className="space-y-1 text-xs text-navy/75">
                  {auditLogs.map((log) => (
                    <li key={log.id}>
                      {new Date(log.createdAt).toLocaleString()} —{" "}
                      <strong>{formatEnumLabel(log.action)}</strong> ({log.entityType})
                      {log.reason ? `: ${log.reason}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
    </GarageGuard>
  );
}
