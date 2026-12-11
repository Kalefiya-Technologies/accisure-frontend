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
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  isPlatformRole,
  PLATFORM_ADMIN_PERMISSIONS,
  PLATFORM_ADMIN_ROLE,
} from "@/app/lib/auth-core";
import type { AccountStatus, UserAccount, UserRole } from "@/app/lib/auth-types";
import {
  buildDemoInvitationLink,
  invitationDisplayStatus,
} from "@/app/lib/platform-onboarding-core";

const PLATFORM_INVITE_ROLES: { value: UserRole; label: string }[] = [
  { value: "Platform Administrator", label: "Platform Administrator" },
  { value: "System Administrator", label: "System Administrator" },
];

export default function PlatformUsersPage() {
  const { accounts, currentUser, createAccountByAdmin, updateAccountStatus, effectivePermissions } =
    useAuth();
  const { state, issueInvitation } = usePlatformOnboarding();
  const { showToast } = useToast();
  const [error, setError] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [demoLink, setDemoLink] = useState<string | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "+2519",
    password: "",
  });
  const [inviteForm, setInviteForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "+251911000001",
    role: "Platform Administrator" as UserRole,
  });

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`,
        permissions: effectivePermissions,
      }
    : null;

  const platformAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.roles.length > 0 && account.roles.every((role) => isPlatformRole(role))
      ),
    [accounts]
  );

  const platformInvites = useMemo(
    () =>
      state.invitations.filter(
        (invite) =>
          invite.insurerId === "platform" ||
          isPlatformRole(invite.role)
      ),
    [state.invitations]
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

  function onInvite(event: FormEvent) {
    event.preventDefault();
    setInviteError("");
    setDemoLink(null);
    const recipientName = `${inviteForm.firstName} ${inviteForm.lastName}`.trim();
    const result = issueInvitation(actor, {
      insurerId: "platform",
      insurerName: "AcciSure Platform",
      recipientName,
      email: inviteForm.email,
      phone: inviteForm.phone,
      role: inviteForm.role,
      ttlHours: 72,
    });
    if (!result.ok) {
      setInviteError(result.error);
      return;
    }
    const link = buildDemoInvitationLink(result.data.rawToken);
    setDemoLink(link);
    showToast({
      type: "success",
      title: "Simulated invitation created",
      message: "No email was sent. Copy the demo activation link below.",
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
              <h2 className="text-sm font-semibold text-navy">Invite User (demo)</h2>
              <p className="mt-1 text-xs text-navy/60">
                Simulated invitation only — generates a demo activation link. No real email is sent.
              </p>
            </div>
            {inviteError ? <AlertBanner type="error" message={inviteError} /> : null}
            <form onSubmit={onInvite} className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="First name"
                value={inviteForm.firstName}
                onChange={(event) =>
                  setInviteForm((prev) => ({ ...prev, firstName: event.target.value }))
                }
                required
              />
              <TextInput
                label="Last name"
                value={inviteForm.lastName}
                onChange={(event) =>
                  setInviteForm((prev) => ({ ...prev, lastName: event.target.value }))
                }
                required
              />
              <TextInput
                label="Email"
                type="email"
                value={inviteForm.email}
                onChange={(event) =>
                  setInviteForm((prev) => ({ ...prev, email: event.target.value }))
                }
                required
              />
              <TextInput
                label="Phone (+251)"
                value={inviteForm.phone}
                onChange={(event) =>
                  setInviteForm((prev) => ({ ...prev, phone: event.target.value }))
                }
                required
              />
              <SelectDropdown
                label="Platform role"
                value={inviteForm.role}
                options={PLATFORM_INVITE_ROLES}
                onChange={(event) =>
                  setInviteForm((prev) => ({
                    ...prev,
                    role: event.target.value as UserRole,
                  }))
                }
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full sm:w-auto">
                  Create demo invitation
                </Button>
              </div>
            </form>
            {demoLink ? (
              <div className="space-y-2 rounded-md border border-accent/30 bg-accent/5 p-3">
                <p className="text-xs font-semibold text-navy">Demo invitation link</p>
                <p className="break-all font-mono text-xs text-midnight">{demoLink}</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(demoLink);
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
              </div>
            ) : null}
            {platformInvites.length > 0 ? (
              <ul className="divide-y divide-navy/10 rounded-md border border-navy/10">
                {platformInvites.slice(0, 8).map((invite) => (
                  <li
                    key={invite.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-navy">
                        {invite.recipientName} · {invite.email}
                      </p>
                      <p className="text-navy/60">
                        {invite.role}
                        {invite.acceptedAt
                          ? ` · Activated ${invite.acceptedAt.slice(0, 10)}`
                          : ""}
                      </p>
                    </div>
                    <StatusBadge status={invitationDisplayStatus(invite.status)} showDot />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className={`${panel} space-y-4 p-5`}>
            <div>
              <h2 className="text-sm font-semibold text-navy">Add platform staff</h2>
              <p className="mt-1 text-xs text-navy/60">
                Immediate account create (no invitation). New accounts receive the{" "}
                {PLATFORM_ADMIN_ROLE} role with platform permissions only.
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
