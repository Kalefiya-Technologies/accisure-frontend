"use client";

import { FormEvent, useMemo, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  isPlatformRole,
  PLATFORM_ADMIN_PERMISSIONS,
  PLATFORM_ADMIN_ROLE,
} from "@/app/lib/auth-core";
import type { AccountStatus, UserAccount } from "@/app/lib/auth-types";

export default function PlatformUsersPage() {
  const { accounts, currentUser, createAccountByAdmin, updateAccountStatus } = useAuth();
  const { showToast } = useToast();
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "+2519",
    password: "",
  });

  const platformAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.roles.length > 0 && account.roles.every((role) => isPlatformRole(role))
      ),
    [accounts]
  );

  const columns: DataTableColumn<UserAccount>[] = [
    {
      key: "name",
      header: "Staff member",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">
            {row.firstName} {row.lastName}
          </p>
          <p className="text-[11px] text-navy/55">{row.email}</p>
        </div>
      ),
    },
    {
      key: "roles",
      header: "Roles",
      render: (row) => <span className="text-sm text-navy/80">{row.roles.join(", ")}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "actions",
      header: "Access",
      align: "right",
      render: (row) => {
        const nextStatus: AccountStatus = row.status === "Active" ? "Suspended" : "Active";
        const isSelf = row.id === currentUser?.id;
        return (
          <Button
            variant="outline"
            size="xs"
            disabled={isSelf}
            onClick={() => {
              const result = updateAccountStatus(row.id, nextStatus);
              if (!result.ok) {
                showToast({
                  type: "error",
                  title: "Could not update status",
                  message: result.error ?? "Try again.",
                });
                return;
              }
              showToast({
                type: "success",
                title: `${row.firstName} ${row.lastName}`,
                message: `Account is now ${nextStatus}.`,
              });
            }}
          >
            {isSelf ? "Current user" : nextStatus === "Suspended" ? "Suspend" : "Activate"}
          </Button>
        );
      },
    },
  ];

  function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    const result = createAccountByAdmin({
      ...form,
      role: PLATFORM_ADMIN_ROLE,
      roles: [PLATFORM_ADMIN_ROLE],
      customPermissions: [],
    });
    if (!result.ok) {
      setError(result.error ?? "Could not create the account.");
      return;
    }
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "+2519",
      password: "",
    });
    showToast({
      type: "success",
      title: "Platform staff added",
      message: result.info ?? "Account provisioned.",
    });
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Platform Users & Roles" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Users & Roles"
            description="Manage AcciSure internal staff accounts. Platform Administrators manage insurance companies; they do not open company policyholders, claims or payments."
          />

          <section className={`${panel} space-y-4 p-5`}>
            <div>
              <h2 className="text-sm font-semibold text-navy">Add platform staff</h2>
              <p className="mt-1 text-xs text-navy/60">
                New accounts receive the {PLATFORM_ADMIN_ROLE} role with platform permissions only.
              </p>
            </div>
            {error && <AlertBanner type="error" message={error} />}
            <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="First name"
                value={form.firstName}
                onChange={(event) => setForm((prev) => ({ ...prev, firstName: event.target.value }))}
                required
              />
              <TextInput
                label="Last name"
                value={form.lastName}
                onChange={(event) => setForm((prev) => ({ ...prev, lastName: event.target.value }))}
                required
              />
              <TextInput
                label="Email"
                type="email"
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                required
              />
              <TextInput
                label="Phone (+251)"
                value={form.phone}
                onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                required
              />
              <TextInput
                label="Temporary password"
                type="password"
                value={form.password}
                onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                required
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full sm:w-auto">
                  Create platform account
                </Button>
              </div>
            </form>
            <div className="rounded-md border border-navy/10 bg-page px-3 py-2 text-xs text-navy/70">
              Default permissions: {PLATFORM_ADMIN_PERMISSIONS.join(" · ")}
            </div>
          </section>

          <DataTable
            data={platformAccounts}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No platform staff accounts"
            emptyDescription="Provision a Platform Administrator account to manage AcciSure."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
