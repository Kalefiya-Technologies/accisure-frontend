"use client";

import React, { useMemo, useState } from "react";
import { ShieldCheck, UserPlus, X } from "lucide-react";
import {
  AccountStatus,
  UserAccount,
  UserRole,
  useAuth,
} from "@/app/context/AuthContext";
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

const ROLE_OPTIONS = [
  { value: "All", label: "All Roles" },
  { value: "Vehicle Owner", label: "Vehicle Owner" },
  { value: "Insurance Staff", label: "Insurance Staff" },
  { value: "Garage Manager", label: "Garage Manager" },
  { value: "System Administrator", label: "System Administrator" },
];

const STATUS_OPTIONS = [
  { value: "All", label: "All Account Statuses" },
  { value: "Active", label: "Active" },
  { value: "Pending", label: "Pending" },
  { value: "Suspended", label: "Suspended" },
];

const INVITE_ROLE_OPTIONS = ROLE_OPTIONS.filter((r) => r.value !== "All");

export default function AdminUsersPage() {
  const {
    accounts,
    currentUser,
    updateAccountStatus,
    createAccountByAdmin,
  } = useAuth();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);

  const [statusChangeTarget, setStatusChangeTarget] = useState<{
    account: UserAccount;
    nextStatus: AccountStatus;
  } | null>(null);

  // Staff / User creation modal (ACC-MOD-02 Section 2.5)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("Insurance Staff");
  const [password, setPassword] = useState("Password123!");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      const matchesRole = roleFilter === "All" || a.role === roleFilter;
      const matchesStatus =
        statusFilter === "All" || a.status === statusFilter;
      const matchesQuery =
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.firstName.toLowerCase().includes(q) ||
        a.lastName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [accounts, query, roleFilter, statusFilter]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function handleConfirmStatusChange() {
    if (!statusChangeTarget) return;
    const { account, nextStatus } = statusChangeTarget;
    const result = updateAccountStatus(account.id, nextStatus);
    if (result.ok) {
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

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim()) {
      setInviteError("All required account fields must be completed.");
      return;
    }
    if (password.length < 8) {
      setInviteError("Temporary password must be at least 8 characters.");
      return;
    }

    const res = createAccountByAdmin({
      firstName,
      lastName,
      email,
      phone,
      password,
      role,
    });

    if (!res.ok) {
      setInviteError(res.error ?? "Unable to create account.");
      return;
    }

    showToast({
      type: "success",
      title: "Account provisioned",
      message: res.info,
    });
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setPassword("Password123!");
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
          <p className="text-[11px] text-navy/60">{a.createdAt}</p>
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
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      sortValue: (a) => a.role,
      render: (a) => (
        <span className="inline-flex rounded-lg bg-page px-2.5 py-1 text-xs font-semibold text-navy">
          {a.role}
        </span>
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
        const isSelf = currentUser?.id === a.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            {a.status !== "Active" && (
              <ActionButton
                intent="approve"
                size="xs"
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
    <RoleGuard requiredPermission="manage:users">
      <AppShell breadcrumbs={[{ label: "User Management" }]}>
        <div className="space-y-5">
          <PageHeader
            title="User & Account Administration"
            description="Provision staff or partner garage accounts and enforce account activation and suspension controls (ACC-AUTH-FR-006)."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Admin Only
              </span>
            }
            actions={
              <Button
                variant="primary"
                size="md"
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => setInviteOpen(true)}
              >
                Create Staff Account
              </Button>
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
            emptyTitle="No matching accounts"
            emptyDescription="Adjust your search or role filters to view user accounts."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>

        {/* Invite / Provision Staff Account Modal */}
        {inviteOpen && (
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
                    Authorized System Administrators can create staff, garage,
                    or admin accounts directly.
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
                  placeholder="adjuster@accisure.com"
                />
                <TextInput
                  label="Phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 201-4420"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <SelectDropdown
                  label="Assigned Role"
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

        {/* Confirm Account Activation / Suspension (ACC-FND-FR-008 + ACC-AUTH-FR-006) */}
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
              : "Activating this account restores verified portal access according to the user's assigned role."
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
