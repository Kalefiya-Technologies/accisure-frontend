"use client";

import { useEffect, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import {
  AlertBanner,
  Button,
  DataTable,
  PageHeader,
  StatusBadge,
  TextInput,
  useToast,
  type DataTableColumn,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import {
  COMPANY_STAFF_ROLES,
  inviteCompanyUser,
  listCompanyUsers,
  roleLabel,
  type CompanyStaffRole,
  type CompanyUser,
} from "@/app/lib/company-users-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

const STATUS_LABEL: Record<CompanyUser["status"], string> = {
  PENDING: "Pending",
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
};

const COLUMNS: DataTableColumn<CompanyUser>[] = [
  { key: "email", header: "Email", render: (user) => user.email },
  { key: "phone", header: "Phone", render: (user) => user.phone ?? "—" },
  {
    key: "roles",
    header: "Roles",
    render: (user) => user.roles.map((role) => roleLabel(role)).join(", "),
  },
  {
    key: "status",
    header: "Status",
    render: (user) => <StatusBadge status={STATUS_LABEL[user.status]} />,
  },
  {
    key: "createdAt",
    header: "Invited",
    render: (user) =>
      new Date(user.createdAt).toLocaleDateString("en-US", {
        dateStyle: "medium",
      }),
  },
];

export function CompanyStaffPanel() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roles, setRoles] = useState<CompanyStaffRole[]>([]);
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCompanyUsers()
      .then((rows) => {
        if (!active) return;
        setUsers(rows);
        setLoadError(null);
      })
      .catch((error) => {
        if (active) setLoadError(nestErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  function toggleRole(role: CompanyStaffRole) {
    setRoles((current) =>
      current.includes(role)
        ? current.filter((entry) => entry !== role)
        : [...current, role]
    );
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    if (!email.trim()) {
      setInviteError("Enter the staff member's email address.");
      return;
    }
    if (roles.length === 0) {
      setInviteError("Choose at least one role.");
      return;
    }
    setInviting(true);
    setInviteError(null);
    try {
      await inviteCompanyUser({ email, phone, roles });
      showToast({
        type: "success",
        title: "Invitation sent",
        message: `${email.trim()} will get an email with a link and a one-time code to activate the account.`,
      });
      setEmail("");
      setPhone("");
      setRoles([]);
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setInviteError(nestErrorMessage(error));
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company staff"
        description="Invite staff to your company workspace and choose what each person can do."
      />

      <form onSubmit={handleInvite} className={`${panel} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold text-midnight">
          Invite a staff member
        </h2>
        {inviteError && <AlertBanner type="error" message={inviteError} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            type="email"
            label="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
            required
          />
          <TextInput
            type="tel"
            label="Phone (optional)"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="off"
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-navy/65">
            Roles
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {COMPANY_STAFF_ROLES.map((role) => {
              const checked = roles.includes(role.code);
              return (
                <label
                  key={role.code}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    checked
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-navy/12 bg-page text-navy/75"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRole(role.code)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{role.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            loading={inviting}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            Send invitation
          </Button>
        </div>
      </form>

      {loadError && <AlertBanner type="error" message={loadError} />}
      <DataTable
        data={users}
        columns={COLUMNS}
        keyExtractor={(user) => user.id}
        loading={loading}
        emptyTitle="No staff yet"
        emptyDescription="Invited staff appear here."
      />
    </div>
  );
}
