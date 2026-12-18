"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Clock,
  History,
  MailPlus,
  RefreshCw,
  X,
} from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import type { UserRole } from "@/app/lib/auth-types";
import type { Invitation, InvitationStatus } from "@/app/lib/platform-onboarding-types";
import {
  buildDemoInvitationLink,
  invitationDisplayStatus,
} from "@/app/lib/platform-onboarding-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { NestInvitationsAudit } from "./NestInvitationsAudit";

const INVITE_ROLES: { value: UserRole; label: string }[] = [
  { value: "Insurance Officer", label: "Insurance Officer" },
  { value: "Underwriter", label: "Underwriter" },
  { value: "Surveyor", label: "Surveyor" },
  { value: "Claims Fraud Investigator", label: "Claims Fraud Investigator" },
  { value: "Settlement Approver", label: "Settlement Approver" },
  { value: "Payment Administrator", label: "Payment Administrator" },
  { value: "Recovery Officer", label: "Recovery Officer" },
  { value: "Tender Officer", label: "Tender Officer" },
  { value: "Customer Service", label: "Customer Service" },
  { value: "Auditor", label: "Auditor" },
  { value: "Management", label: "Management" },
  { value: "Garage Manager", label: "Garage Manager" },
];

const STATUS_OPTIONS = [
  { value: "All", label: "All Invitation Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Resent", label: "Resent" },
  { value: "Accepted", label: "Activated" },
  { value: "Expired", label: "Expired" },
  { value: "Revoked", label: "Revoked" },
];

function AdminInvitationsContent() {
  const searchParams = useSearchParams();
  const { currentUser, effectivePermissions } = useAuth();
  const { state: opsState } = useInsuranceOps();
  const { emitSystemNotification } = useNotifications();
  const { showToast } = useToast();
  const {
    state,
    issueInvitation,
    resendInvite,
    revokeInvite,
    runExpirySweep,
  } = usePlatformOnboarding();

  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  // Create Invitation Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [insurerId, setInsurerId] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("Insurance Officer");
  const [ttlHours, setTtlHours] = useState("72");
  const [createError, setCreateError] = useState<string | null>(null);

  // Lifecycle History Modal
  const [historyTarget, setHistoryTarget] = useState<Invitation | null>(null);

  // Revoke Modal
  const [revokeTarget, setRevokeTarget] = useState<Invitation | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [demoInviteLink, setDemoInviteLink] = useState<string | null>(null);

  const insurerChoices = useMemo(() => {
    const approvedFromApps = state.applications
      .filter((a) => a.status === "Approved" && a.approvedInsurerId)
      .map((a) => ({ id: a.approvedInsurerId!, name: a.companyName }));
    const combined = new Map<string, string>();
    for (const c of opsState.insuranceCompanies) combined.set(c.id, c.name);
    for (const c of approvedFromApps) combined.set(c.id, c.name);
    return Array.from(combined.entries()).map(([id, name]) => ({ id, name }));
  }, [opsState.insuranceCompanies, state.applications]);

  const counts = useMemo(() => {
    const map: Record<InvitationStatus, number> = {
      Pending: 0,
      Resent: 0,
      Accepted: 0,
      Expired: 0,
      Revoked: 0,
    };
    for (const inv of state.invitations) map[inv.status] += 1;
    return map;
  }, [state.invitations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.invitations.filter((inv) => {
      const matchesStatus = statusFilter === "All" || inv.status === statusFilter;
      const matchesQuery =
        !q ||
        inv.id.toLowerCase().includes(q) ||
        inv.recipientName.toLowerCase().includes(q) ||
        inv.email.toLowerCase().includes(q) ||
        inv.insurerName.toLowerCase().includes(q) ||
        inv.role.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [state.invitations, query, statusFilter]);

  const pageSize = 8;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`,
        permissions: effectivePermissions,
      }
    : null;

  const selectedEvents = useMemo(() => {
    if (!historyTarget) return [];
    return state.invitationEvents
      .filter((e) => e.invitationId === historyTarget.id)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [state.invitationEvents, historyTarget]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    const activeChoice =
      insurerChoices.find((c) => c.id === insurerId) ?? insurerChoices[0];
    if (!activeChoice) {
      setCreateError("Approve an insurance company before issuing an invitation.");
      return;
    }
    const parsedTtl = Number.parseInt(ttlHours, 10);
    const res = issueInvitation(actor, {
      insurerId: activeChoice.id,
      insurerName: activeChoice.name,
      recipientName,
      email,
      phone,
      role,
      ttlHours: Number.isFinite(parsedTtl) && parsedTtl > 0 ? parsedTtl : 72,
    });
    if (!res.ok) {
      setCreateError(res.error);
      return;
    }
    emitSystemNotification({
      title: "Onboarding invitation created",
      message: `Invitation ${res.data.invitation.id} sent to ${res.data.invitation.email} (${role}).`,
      type: "Update",
      relatedModule: "Administration",
      relatedRecord: res.data.invitation.id,
      href: "/admin/invitations",
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    const link = buildDemoInvitationLink(res.data.rawToken);
    setDemoInviteLink(link);
    showToast({
      type: "success",
      title: "Simulated invitation created",
      message: `No email was sent. Copy the demo link for ${res.data.invitation.email}.`,
    });
    setRecipientName("");
    setEmail("");
    setPhone("");
    setCreateOpen(false);
  }

  function handleResend(inv: Invitation) {
    const res = resendInvite(actor, inv.id, 72);
    if (!res.ok) {
      showToast({ type: "error", title: "Resend failed", message: res.error });
      return;
    }
    emitSystemNotification({
      title: "Onboarding invitation resent",
      message: `Invitation ${inv.id} resent to ${inv.email}; prior token invalidated.`,
      type: "Reminder",
      relatedModule: "Administration",
      relatedRecord: inv.id,
      href: "/admin/invitations",
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    const link = buildDemoInvitationLink(res.data.rawToken);
    setDemoInviteLink(link);
    showToast({
      type: "info",
      title: "Invitation resent (demo)",
      message: `Resend #${res.data.invitation.resendCount}. No email was sent — copy the new demo link.`,
    });
  }

  function handleRevoke(e: React.FormEvent) {
    e.preventDefault();
    if (!revokeTarget) return;
    setRevokeError(null);
    const res = revokeInvite(actor, revokeTarget.id, revokeReason);
    if (!res.ok) {
      setRevokeError(res.error);
      return;
    }
    showToast({
      type: "warning",
      title: "Invitation revoked",
      message: `${revokeTarget.id} has been revoked and logged.`,
    });
    setRevokeTarget(null);
    setRevokeReason("");
  }

  function handleExpirySweep() {
    const count = runExpirySweep();
    showToast({
      type: count > 0 ? "warning" : "info",
      title: "Expiry sweep completed",
      message:
        count > 0
          ? `${count} overdue invitation(s) transitioned to Expired and recorded.`
          : "No newly expired invitations found.",
    });
  }

  const columns: DataTableColumn<Invitation>[] = [
    {
      key: "id",
      header: "Invitation",
      sortable: true,
      sortValue: (i) => i.id,
      render: (i) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{i.id}</p>
          <p className="text-xs text-navy/60">Created {i.createdAt.slice(0, 10)}</p>
        </div>
      ),
    },
    {
      key: "recipient",
      header: "Invitee & Insurer",
      render: (i) => (
        <div>
          <p className="font-semibold text-navy">{i.recipientName}</p>
          <p className="text-xs text-navy/65">{i.email}</p>
          <p className="text-[11px] font-medium text-navy/55">{i.insurerName}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Target Role",
      render: (i) => (
        <span className="inline-flex rounded-lg bg-page px-2 py-0.5 text-xs font-semibold text-navy">
          {i.role}
        </span>
      ),
    },
    {
      key: "lifecycle",
      header: "Lifecycle Metrics",
      render: (i) => (
        <div className="space-y-0.5 text-xs text-navy/75">
          <p>Resends: <span className="font-semibold text-midnight">{i.resendCount}</span></p>
          <p className="font-mono text-[11px]">
            Expires: {i.expiresAt.replace("T", " ").slice(0, 16)}Z
          </p>
          {i.acceptedAt && (
            <p className="font-mono text-[11px] text-success">
              Activated: {i.acceptedAt.replace("T", " ").slice(0, 16)}Z
            </p>
          )}
          {i.expiredAt && (
            <p className="font-mono text-[11px] text-navy/60">
              Expired: {i.expiredAt.replace("T", " ").slice(0, 16)}Z
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (i) => (
        <StatusBadge status={invitationDisplayStatus(i.status)} showDot />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (i) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            variant="outline"
            size="xs"
            leftIcon={<History className="h-3 w-3" />}
            onClick={() => setHistoryTarget(i)}
          >
            Lifecycle
          </Button>
          {i.status !== "Accepted" && i.status !== "Revoked" && (
            <Button
              variant="secondary"
              size="xs"
              leftIcon={<RefreshCw className="h-3 w-3" />}
              onClick={() => handleResend(i)}
            >
              Resend
            </Button>
          )}
          {i.status !== "Accepted" && i.status !== "Revoked" && (
            <ActionButton
              intent="reject"
              size="xs"
              onClick={() => {
                setRevokeError(null);
                setRevokeTarget(i);
              }}
            >
              Revoke
            </ActionButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="user:manage">
      <AppShell
        breadcrumbs={[
          { label: "Administration", href: "/admin/users" },
          { label: "Onboarding Invitations" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Onboarding Invitations & Lifecycle Audit"
            description="Simulated invitations for demo onboarding. Creation, resend, activation, and expiry are recorded locally — no real email is sent."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Clock className="h-3.5 w-3.5" />}
                  onClick={handleExpirySweep}
                >
                  Run Expiry Sweep
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<MailPlus className="h-4 w-4" />}
                  onClick={() => {
                    setCreateError(null);
                    setCreateOpen(true);
                  }}
                >
                  Create Invitation
                </Button>
              </div>
            }
          />

          {demoInviteLink ? (
            <section className={`${panel} space-y-3 p-4`}>
              <AlertBanner
                type="info"
                title="Demo invitation link"
                message="Copy this link for simulated activation. No email was delivered."
              />
              <p className="break-all font-mono text-xs text-midnight">{demoInviteLink}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(demoInviteLink);
                    showToast({
                      type: "success",
                      title: "Copied",
                      message: "Demo invitation link copied.",
                    });
                  } catch {
                    showToast({
                      type: "error",
                      title: "Copy failed",
                      message: "Copy the link manually.",
                    });
                  }
                }}
              >
                Copy Invitation Link
              </Button>
            </section>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Active (Pending / Resent)</p>
              <p className="mt-1 text-2xl font-bold text-navy">{counts.Pending + counts.Resent}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Accepted</p>
              <p className="mt-1 text-2xl font-bold text-success">{counts.Accepted}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Expired (Recorded)</p>
              <p className="mt-1 text-2xl font-bold text-navy/70">{counts.Expired}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Total Lifecycle Events</p>
              <p className="mt-1 text-2xl font-bold text-primary">{state.invitationEvents.length}</p>
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Invitations
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search ID, recipient name, email, insurer, or role..."
              />
            </div>
            <div className="md:col-span-4">
              <SelectDropdown
                label="Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={STATUS_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(i) => i.id}
            emptyTitle="No invitations found"
            emptyDescription="Issue an invitation here or approve an insurer application under ACC-PLAT-03."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>

        {/* Create Invitation Modal */}
        {createOpen && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setCreateOpen(false)}
          >
            <form
              onSubmit={handleCreate}
              className="w-full max-w-lg space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">Create Onboarding Invitation</h2>
                  <p className="text-xs text-navy/65">
                    Generates a single-use SHA-256 hashed token with expiry tracking.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {createError && <AlertBanner type="error" message={createError} />}

              <SelectDropdown
                label="Approved Insurer / Tenant"
                value={insurerId || insurerChoices[0]?.id || ""}
                onChange={(e) => {
                  setInsurerId(e.target.value);
                }}
                options={
                  insurerChoices.length > 0
                    ? insurerChoices.map((c) => ({ value: c.id, label: c.name }))
                    : [{ value: "", label: "No approved insurance companies yet" }]
                }
              />

              <TextInput
                label="Recipient Full Name"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Tigist Lemma"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Work Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@insurer.et"
                />
                <TextInput
                  label="Phone (+251)"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => {
                    const norm = normalizeEthiopianPhone(phone);
                    if (norm) setPhone(norm);
                  }}
                  placeholder="+251911000000"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <SelectDropdown
                  label="Assigned Role"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  options={INVITE_ROLES}
                />
                <TextInput
                  label="Expiry (Hours)"
                  type="number"
                  min={1}
                  max={720}
                  required
                  value={ttlHours}
                  onChange={(e) => setTtlHours(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton intent="cancel" onClick={() => setCreateOpen(false)} />
                <ActionButton intent="submit" type="submit">
                  Issue Invitation
                </ActionButton>
              </div>
            </form>
          </div>
        )}

        {/* Invitation Lifecycle History Modal */}
        {historyTarget && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setHistoryTarget(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">
                    Invitation Lifecycle — {historyTarget.id}
                  </h2>
                  <p className="text-xs text-navy/65">
                    {historyTarget.recipientName} ({historyTarget.email}) · {historyTarget.insurerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryTarget(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-page p-3 text-xs">
                <div>
                  Current Status: <StatusBadge status={historyTarget.status} showDot />
                </div>
              </div>

              <ul className="space-y-2.5">
                {selectedEvents.map((evt) => (
                  <li key={evt.id} className="rounded-xl border border-navy/10 bg-page p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-card px-2 py-0.5 text-xs font-bold text-navy">
                        {evt.eventType}
                      </span>
                      <span className="font-mono text-[11px] text-navy/60">
                        {evt.occurredAt.replace("T", " ").slice(0, 19)}Z
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-midnight">{evt.note}</p>
                    <p className="mt-1 text-[11px] text-navy/65">
                      Actor: {evt.actorName} · Expiry Target: {evt.expiresAt.replace("T", " ").slice(0, 16)}Z
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-navy/50">
                      Token SHA-256: {evt.tokenHashSnapshot}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={() => setHistoryTarget(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Revoke Invitation Modal */}
        {revokeTarget && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setRevokeTarget(null)}
          >
            <form
              onSubmit={handleRevoke}
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">Revoke Invitation {revokeTarget.id}</h2>
                  <p className="text-xs text-navy/65">{revokeTarget.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {revokeError && <AlertBanner type="error" message={revokeError} />}
              <TextArea
                label="Revocation Reason"
                required
                rows={3}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="State why this invitation is being revoked..."
              />
              <div className="flex justify-end gap-2">
                <ActionButton intent="cancel" onClick={() => setRevokeTarget(null)} />
                <ActionButton intent="reject" type="submit">
                  Confirm Revoke
                </ActionButton>
              </div>
            </form>
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function AdminInvitationsPage() {
  if (isBackendAuthConfigured()) {
    return <NestInvitationsAudit />;
  }
  return (
    <Suspense fallback={<PageLoader label="Loading invitations…" />}>
      <AdminInvitationsContent />
    </Suspense>
  );
}
