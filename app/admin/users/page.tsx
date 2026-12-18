"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Building2, MailCheck, SlidersHorizontal, UserPlus, X } from "lucide-react";
import {
  ALL_GRANULAR_PERMISSIONS,
  AccountStatus,
  Permission,
  UserAccount,
  UserRole,
  useAuth,
} from "@/app/context/AuthContext";
import {
  isInsurerWorkspaceRole,
  isPlatformRole,
  normalizeEthiopianPhone,
} from "@/app/lib/auth-core";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  PasswordInput,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import { CompanyStaffPanel } from "./CompanyStaffPanel";

const ALL_ROLES: UserRole[] = [
  "Vehicle Owner",
  "Insurance Officer",
  "Underwriter",
  "Surveyor",
  "Claims Fraud Investigator",
  "Settlement Approver",
  "Garage Manager",
  "Payment Administrator",
  "Recovery Officer",
  "Tender Officer",
  "Customer Service",
  "Auditor",
  "Management",
  "Traffic Police",
  "Platform Administrator",
];

const ROLE_OPTIONS = [
  { value: "All", label: "All Roles" },
  ...ALL_ROLES.map((r) => ({ value: r, label: r })),
];

const STATUS_OPTIONS = [
  { value: "All", label: "All Account Statuses" },
  { value: "Active", label: "Active" },
  { value: "Pending", label: "Pending" },
  { value: "Suspended", label: "Suspended" },
];

const INVITE_ROLE_OPTIONS = ALL_ROLES.map((r) => ({ value: r, label: r }));

function AdminUsersContent() {
  const searchParams = useSearchParams();
  const {
    accounts,
    currentUser,
    updateAccountStatus,
    updateAccountAccess,
    createAccountByAdmin,
  } = useAuth();
  const { emitSystemNotification } = useNotifications();
  const { state: opsState } = useInsuranceOps();
  const { state: onboardingState } = usePlatformOnboarding();
  const { showToast } = useToast();

  const insurerChoices = useMemo(() => {
    const combined = new Map<string, string>();
    for (const c of opsState.insuranceCompanies) combined.set(c.id, c.name);
    for (const app of onboardingState.applications) {
      if (app.status === "Approved" && app.approvedInsurerId) {
        combined.set(app.approvedInsurerId, app.companyName);
      }
    }
    return Array.from(combined.entries()).map(([id, name]) => ({ id, name }));
  }, [opsState.insuranceCompanies, onboardingState.applications]);

  const insurerNameById = useMemo(
    () => new Map(insurerChoices.map((c) => [c.id, c.name])),
    [insurerChoices]
  );

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);

  const directoryMode = useMemo(() => {
    const roles = currentUser?.roles?.length
      ? currentUser.roles
      : currentUser
        ? [currentUser.role]
        : [];
    return roles.length > 0 && roles.every(isPlatformRole);
  }, [currentUser]);

  const [statusChangeTarget, setStatusChangeTarget] = useState<{
    account: UserAccount;
    nextStatus: AccountStatus;
  } | null>(null);

  // Multi-role & individual permission editor modal
  const [accessTarget, setAccessTarget] = useState<UserAccount | null>(null);
  const [draftRoles, setDraftRoles] = useState<UserRole[]>([]);
  const [draftPerms, setDraftPerms] = useState<Permission[]>([]);
  const [draftInsurerId, setDraftInsurerId] = useState<string>("");
  const [accessError, setAccessError] = useState<string | null>(null);

  // Staff / User creation modal
  const [inviteOpen, setInviteOpen] = useState(
    () => !directoryMode && searchParams.get("action") === "create-user",
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("Insurance Officer");
  const [selectedInsurerId, setSelectedInsurerId] = useState<string>("");
  const [password, setPassword] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const directoryAccounts = useMemo(() => {
    const liveAccounts = accounts.filter((a) => !a.isSeed);
    if (!directoryMode) return liveAccounts;
    return liveAccounts.filter((a) => {
      const roles = a.roles?.length ? a.roles : [a.role];
      if (roles.every(isPlatformRole)) return false;
      return Boolean(a.insurerId) || roles.some(isInsurerWorkspaceRole);
    });
  }, [accounts, directoryMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return directoryAccounts.filter((a) => {
      const matchesRole =
        roleFilter === "All" || a.roles.includes(roleFilter as UserRole);
      const matchesStatus =
        statusFilter === "All" || a.status === statusFilter;
      const matchesQuery =
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.firstName.toLowerCase().includes(q) ||
        a.lastName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.insurerId &&
          (insurerNameById.get(a.insurerId) ?? a.insurerId)
            .toLowerCase()
            .includes(q));
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [directoryAccounts, insurerNameById, query, roleFilter, statusFilter]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openAccessModal(account: UserAccount) {
    setAccessTarget(account);
    setDraftRoles(account.roles.length > 0 ? account.roles : [account.role]);
    setDraftPerms(account.customPermissions ?? []);
    setDraftInsurerId(account.insurerId ?? insurerChoices[0]?.id ?? "");
    setAccessError(null);
  }

  function toggleDraftRole(targetRole: UserRole) {
    setDraftRoles((prev) =>
      prev.includes(targetRole)
        ? prev.filter((r) => r !== targetRole)
        : [...prev, targetRole]
    );
  }

  function toggleDraftPerm(perm: Permission) {
    setDraftPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  }

  function handleSaveAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!accessTarget) return;
    setAccessError(null);
    const needsInsurer = draftRoles.some(isInsurerWorkspaceRole);
    const resolvedInsurerId = needsInsurer
      ? (draftInsurerId || insurerChoices[0]?.id || "").trim()
      : undefined;
    if (needsInsurer && !resolvedInsurerId) {
      setAccessError("Select an approved insurance company workspace for insurer staff roles.");
      return;
    }
    const res = updateAccountAccess(
      accessTarget.id,
      draftRoles,
      draftPerms,
      resolvedInsurerId
    );
    if (!res.ok) {
      setAccessError(res.error ?? "Unable to update access.");
      return;
    }
    emitSystemNotification({
      title: "User roles & permissions updated",
      message: `${accessTarget.firstName} ${accessTarget.lastName} access updated (${draftRoles.join(", ")}).`,
      type: "Update",
      relatedModule: "Administration",
      relatedRecord: accessTarget.id,
      href: "/admin/users",
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    showToast({
      type: "success",
      title: "Roles & permissions updated",
      message: `${accessTarget.firstName} ${accessTarget.lastName} access saved.`,
    });
    setAccessTarget(null);
  }

  function handleConfirmStatusChange() {
    if (!statusChangeTarget) return;
    const { account, nextStatus } = statusChangeTarget;
    const result = updateAccountStatus(account.id, nextStatus);
    if (result.ok) {
      emitSystemNotification({
        title: `Account ${nextStatus.toLowerCase()}`,
        message: `${account.firstName} ${account.lastName} (${account.email}) status changed to ${nextStatus}.`,
        type: nextStatus === "Suspended" ? "Alert" : "Approval",
        relatedModule: "Administration",
        relatedRecord: account.id,
        href: "/admin/users",
        requiredPermission: "user:manage",
        targetPermission: "user:manage",
      });
      showToast({
        type: nextStatus === "Suspended" ? "warning" : "success",
        title: `Account ${account.id} updated`,
        message: `${account.firstName} ${account.lastName} is now ${nextStatus}.`,
      });
    } else {
      showToast({
        type: "error",
        title: "Action denied",
        message: result.error ?? "Unable to update account status.",
      });
    }
    setStatusChangeTarget(null);
  }

  function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);

    const normalizedPhone = normalizeEthiopianPhone(phone);
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim()) {
      setInviteError("All required account fields must be completed.");
      return;
    }
    if (!normalizedPhone) {
      setInviteError("Enter a valid Ethiopian phone number in +251 format (e.g. +251911000000).");
      return;
    }
    if (password.length < 8) {
      setInviteError("Temporary password must be at least 8 characters.");
      return;
    }
    const needsInsurer = isInsurerWorkspaceRole(role);
    const resolvedInsurerId = needsInsurer
      ? (selectedInsurerId || insurerChoices[0]?.id || "").trim()
      : undefined;
    if (needsInsurer && !resolvedInsurerId) {
      setInviteError("Approve an insurance company before creating insurer workspace staff.");
      return;
    }

    const res = createAccountByAdmin({
      firstName,
      lastName,
      email,
      phone: normalizedPhone,
      password,
      role,
      insurerId: resolvedInsurerId,
    });

    if (!res.ok) {
      setInviteError(res.error ?? "Unable to create account.");
      return;
    }

    emitSystemNotification({
      title: "New staff account provisioned",
      message: `${firstName} ${lastName} (${role}) created and activated.`,
      type: "Update",
      relatedModule: "Administration",
      relatedRecord: email.trim().toLowerCase(),
      href: "/admin/users",
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    showToast({
      type: "success",
      title: "Account provisioned",
      message: res.info,
    });
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setInviteOpen(false);
  }

  const columns: DataTableColumn<UserAccount>[] = [
    {
      key: "id",
      header: "Account",
      sortable: true,
      sortValue: (a) => a.id,
      render: (a) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{a.id}</p>
          <p className="text-xs text-navy/60">{a.createdAt}</p>
        </div>
      ),
    },
    {
      key: "name",
      header: "Member",
      sortable: true,
      sortValue: (a) => `${a.firstName} ${a.lastName}`,
      render: (a) => (
        <div>
          <p className="font-semibold text-navy">
            {a.firstName} {a.middleName ? `${a.middleName} ` : ""}
            {a.lastName}
          </p>
          <p className="text-xs text-navy/65">{a.email}</p>
          {a.insurerId && (
            <p className="text-[11px] font-medium text-primary">
              {insurerNameById.get(a.insurerId) ?? a.insurerId}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "roles",
      header: "Assigned Roles & Extras",
      render: (a) => (
        <div className="flex flex-wrap gap-1">
          {a.roles.map((r) => (
            <span
              key={r}
              className="inline-flex rounded-lg bg-page px-2 py-0.5 text-xs font-semibold text-navy"
            >
              {r}
            </span>
          ))}
          {(a.customPermissions?.length ?? 0) > 0 && (
            <span className="inline-flex rounded-lg bg-accent/15 px-2 py-0.5 text-xs font-semibold text-navy">
              +{a.customPermissions?.length} custom
            </span>
          )}
        </div>
      ),
    },
    {
      key: "verified",
      header: "Email Status",
      render: (a) => (
        <StatusBadge
          status={a.emailVerified ? "Verified" : "Pending"}
          showDot
        />
      ),
    },
    {
      key: "status",
      header: "Account Status",
      render: (a) => <StatusBadge status={a.status} showDot />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (a) => {
        if (directoryMode) {
          return (
            <span className="text-xs font-medium text-navy/55">View only</span>
          );
        }
        const isSelf = currentUser?.id === a.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="xs"
              leftIcon={<SlidersHorizontal className="h-3 w-3" />}
              onClick={() => openAccessModal(a)}
            >
              Access
            </Button>
            {a.status !== "Active" && (
              <ActionButton
                intent="approve"
                size="xs"
                disabled={isSelf}
                onClick={() =>
                  setStatusChangeTarget({ account: a, nextStatus: "Active" })
                }
              >
                Activate
              </ActionButton>
            )}
            {a.status !== "Suspended" && (
              <ActionButton
                intent="reject"
                size="xs"
                disabled={isSelf}
                onClick={() =>
                  setStatusChangeTarget({ account: a, nextStatus: "Suspended" })
                }
              >
                Suspend
              </ActionButton>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <RoleGuard
      requiredPermission="user:manage"
      signInPath={directoryMode ? "/platform/login" : "/login"}
    >
      <AppShell breadcrumbs={[{ label: directoryMode ? "Employee Directory" : "Administration" }]}>
        <div className="space-y-5">
          <PageHeader
            title={
              directoryMode
                ? "Employee Directory"
                : "User, Role & Permission Administration"
            }
            description={
              directoryMode
                ? "Read-only view of company staff across insurer workspaces. Platform administrators can view employee, company and status — role assignment stays with the Company Administrator."
                : "Provision accounts, assign multiple roles or individual permissions, and enforce account activation or suspension."
            }
            actions={
              directoryMode ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/platform/companies">
                    <Button variant="outline" size="md" leftIcon={<Building2 className="h-4 w-4" />}>
                      Companies
                    </Button>
                  </Link>
                  <Link href="/admin/invitations">
                    <Button variant="outline" size="md" leftIcon={<MailCheck className="h-4 w-4" />}>
                      Invitations
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/admin/insurer-applications">
                    <Button variant="outline" size="md" leftIcon={<Building2 className="h-4 w-4" />}>
                      Insurer Applications
                    </Button>
                  </Link>
                  <Link href="/admin/invitations">
                    <Button variant="outline" size="md" leftIcon={<MailCheck className="h-4 w-4" />}>
                      Invitations
                    </Button>
                  </Link>
                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<UserPlus className="h-4 w-4" />}
                    onClick={() => setInviteOpen(true)}
                  >
                    Create Staff Account
                  </Button>
                </div>
              )
            }
          />

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-6">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Users
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search name, email, or account ID..."
              />
            </div>
            <div className="md:col-span-3">
              <SelectDropdown
                label="Role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                options={ROLE_OPTIONS}
              />
            </div>
            <div className="md:col-span-3">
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
            keyExtractor={(a) => a.id}
            emptyTitle={
              directoryAccounts.length === 0
                ? directoryMode
                  ? "No company employees found"
                  : "No registered user accounts"
                : "No matching accounts"
            }
            emptyDescription={
              directoryAccounts.length === 0
                ? directoryMode
                  ? "Employees appear here after they are provisioned inside a company workspace."
                  : "Accounts created by administrators or registered through the portal will appear here."
                : "Adjust your search or role filters to view user accounts."
            }
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>

        {/* Multi-Role & Custom Permissions Modal */}
        {accessTarget && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setAccessTarget(null)}
          >
            <form
              onSubmit={handleSaveAccess}
              className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">
                    Edit Roles &amp; Permissions — {accessTarget.firstName}{" "}
                    {accessTarget.lastName}
                  </h2>
                  <p className="text-xs text-navy/65">
                    Assign one or more roles plus individual permission overrides.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAccessTarget(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {accessError && (
                <AlertBanner type="error" message={accessError} />
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy/65">
                  Assigned Roles (Multi-Select)
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ALL_ROLES.map((r) => {
                    const checked = draftRoles.includes(r);
                    return (
                      <label
                        key={r}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          checked
                            ? "border-primary bg-primary/8 text-primary"
                            : "border-navy/12 bg-page text-navy/75"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDraftRole(r)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span>{r}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {draftRoles.some(isInsurerWorkspaceRole) && (
                <div className="space-y-1.5 border-t border-navy/10 pt-3">
                  <SelectDropdown
                    label="Insurance Company Workspace"
                    value={draftInsurerId || insurerChoices[0]?.id || ""}
                    onChange={(e) => setDraftInsurerId(e.target.value)}
                    options={
                      insurerChoices.length > 0
                        ? insurerChoices.map((c) => ({ value: c.id, label: c.name }))
                        : [{ value: "", label: "No approved insurance companies yet" }]
                    }
                  />
                </div>
              )}

              <div className="space-y-2 border-t border-navy/10 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy/65">
                  Individual Custom Permissions
                </p>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {ALL_GRANULAR_PERMISSIONS.map((perm) => {
                    const checked = draftPerms.includes(perm);
                    return (
                      <label
                        key={perm}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
                          checked
                            ? "border-accent bg-accent/15 font-semibold text-navy"
                            : "border-navy/10 bg-page text-navy/70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDraftPerm(perm)}
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span className="truncate">{perm}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-navy/10 pt-3">
                <ActionButton
                  intent="cancel"
                  onClick={() => setAccessTarget(null)}
                />
                <ActionButton intent="save" type="submit">
                  Save Access
                </ActionButton>
              </div>
            </form>
          </div>
        )}

        {/* Invite / Provision Staff Account Modal */}
        {inviteOpen && !directoryMode && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setInviteOpen(false)}
          >
            <form
              onSubmit={handleCreateStaff}
              className="w-full max-w-lg space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">
                    Provision Staff or Partner Account
                  </h2>
                  <p className="text-xs text-navy/65">
                    Authorized Platform Administrators can create insurer staff
                    accounts. This does not give the Platform Administrator
                    access to insurer claims, customers, or payments.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {inviteError && (
                <AlertBanner type="error" message={inviteError} />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="First Name"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                <TextInput
                  label="Last Name"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Work Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                />
                <TextInput
                  label="Phone (+251)"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => {
                    const normalized = normalizeEthiopianPhone(phone);
                    if (normalized) setPhone(normalized);
                  }}
                  placeholder="+251911000000"
                />
              </div>

              {isInsurerWorkspaceRole(role) && (
                <SelectDropdown
                  label="Insurance Company Workspace"
                  required
                  value={selectedInsurerId || insurerChoices[0]?.id || ""}
                  onChange={(e) => setSelectedInsurerId(e.target.value)}
                  options={
                    insurerChoices.length > 0
                      ? insurerChoices.map((c) => ({ value: c.id, label: c.name }))
                      : [{ value: "", label: "No approved insurance companies yet" }]
                  }
                />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <SelectDropdown
                  label="Primary Role"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  options={INVITE_ROLE_OPTIONS}
                />
                <PasswordInput
                  label="Initial Password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton
                  intent="cancel"
                  onClick={() => setInviteOpen(false)}
                />
                <ActionButton intent="submit" type="submit">
                  Create Account
                </ActionButton>
              </div>
            </form>
          </div>
        )}

        {/* Confirm Account Activation / Suspension */}
        <ConfirmDialog
          open={Boolean(statusChangeTarget)}
          title={
            statusChangeTarget?.nextStatus === "Suspended"
              ? `Suspend ${statusChangeTarget.account.firstName} ${statusChangeTarget.account.lastName}?`
              : `Activate ${statusChangeTarget?.account.firstName ?? ""} ${statusChangeTarget?.account.lastName ?? ""}?`
          }
          description={
            statusChangeTarget?.nextStatus === "Suspended"
              ? "Suspended accounts are immediately blocked from signing in or accessing protected AcciSure pages."
              : "Activating this account restores verified portal access according to the user's assigned roles and permissions."
          }
          confirmLabel={
            statusChangeTarget?.nextStatus === "Suspended"
              ? "Suspend Account"
              : "Activate Account"
          }
          intent={
            statusChangeTarget?.nextStatus === "Suspended" ? "danger" : "success"
          }
          onConfirm={handleConfirmStatusChange}
          onCancel={() => setStatusChangeTarget(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}

export default function AdminUsersPage() {
  const companyApi = useCompanyApiSession();

  if (companyApi) {
    return (
      <RoleGuard requiredPermission="user:manage">
        <AppShell breadcrumbs={[{ label: "Company staff" }]}>
          <CompanyStaffPanel />
        </AppShell>
      </RoleGuard>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-navy/60">
          Loading administration workspace...
        </div>
      }
    >
      <AdminUsersContent />
    </Suspense>
  );
}
