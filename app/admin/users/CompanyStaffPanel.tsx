"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Mail, SlidersHorizontal, UserPlus, X } from "lucide-react";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTable,
  DatePicker,
  EthiopianPhoneInput,
  PageHeader,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
  type DataTableColumn,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isValidEmail, normalizeEthiopianPhone } from "@/app/lib/auth-core";
import {
  ACCOUNT_STATUSES,
  COMPANY_STAFF_ROLES,
  activateCompanyStaff,
  changeCompanyStaffRoles,
  companySessionUserId,
  createCompanyStaff,
  deactivateCompanyStaff,
  inviteCompanyUser,
  listCompanyUsers,
  resetCompanyStaffPassword,
  resendCompanyStaffInvitation,
  roleLabel,
  staffActionAvailability,
  staffMatchesQuery,
  suspendCompanyStaff,
  terminateCompanyStaff,
  updateCompanyStaff,
  type AccountStatus,
  type CompanyStaff,
  type CompanyStaffRole,
} from "@/app/lib/company-users-api";
import {
  validateAddStaffForm,
  validateInviteForm,
} from "@/app/lib/company-staff-onboarding";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

type StaffFormValue = {
  firstName: string;
  lastName: string;
  employeeId: string;
  phone: string;
  email: string;
  department: string;
  jobTitle: string;
  branch: string;
  employmentStartDate: string;
  roles: CompanyStaffRole[];
};

type ConfirmKind =
  | "activate"
  | "deactivate"
  | "suspend"
  | "terminate"
  | "resetPassword";

type DetailMode = "view" | "edit" | "roles";

function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function emptyForm(): StaffFormValue {
  return {
    firstName: "",
    lastName: "",
    employeeId: "",
    phone: "",
    email: "",
    department: "",
    jobTitle: "",
    branch: "",
    employmentStartDate: localToday(),
    roles: [],
  };
}

function formFromStaff(staff: CompanyStaff): StaffFormValue {
  return {
    firstName: staff.firstName,
    lastName: staff.lastName,
    employeeId: staff.employeeId ?? "",
    phone: staff.phone ?? "",
    email: staff.email ?? "",
    department: staff.department,
    jobTitle: staff.jobTitle,
    branch: staff.branch,
    employmentStartDate: staff.employmentStartDate ?? localToday(),
    roles: staff.roles.filter((role): role is CompanyStaffRole =>
      COMPANY_STAFF_ROLES.some((option) => option.code === role),
    ),
  };
}

function validateStaffForm(form: StaffFormValue, requireRoles: boolean): string | null {
  if (!form.firstName.trim() || !form.lastName.trim()) {
    return "Enter the employee's first and last name.";
  }
  if (!form.employeeId.trim()) {
    return "Enter an employee ID unique to this company.";
  }
  if (!normalizeEthiopianPhone(form.phone)) {
    return "Enter a valid Ethiopian phone number.";
  }
  if (form.email.trim() && !isValidEmail(form.email)) {
    return "Enter a valid email address, or leave email blank.";
  }
  if (!form.employmentStartDate) {
    return "Choose the employment start date.";
  }
  if (requireRoles && form.roles.length === 0) {
    return "Choose at least one role.";
  }
  return null;
}

function toggleRole(
  roles: CompanyStaffRole[],
  role: CompanyStaffRole,
): CompanyStaffRole[] {
  return roles.includes(role)
    ? roles.filter((entry) => entry !== role)
    : [...roles, role];
}

const STATUS_FILTERS = [
  { value: "All", label: "All account statuses" },
  ...ACCOUNT_STATUSES.map((status) => ({ value: status, label: status })),
];

const CONFIRM_COPY: Record<
  ConfirmKind,
  { title: (name: string) => string; description: string; label: string; intent: "danger" | "warning" | "success" }
> = {
  activate: {
    title: (name) => `Activate ${name}?`,
    description:
      "This restores sign-in. Invited employees must finish registration instead. Terminated staff are treated as a rehire.",
    label: "Activate",
    intent: "success",
  },
  deactivate: {
    title: (name) => `Deactivate ${name}?`,
    description: "They will not be able to sign in. All open sessions are signed out.",
    label: "Deactivate",
    intent: "warning",
  },
  suspend: {
    title: (name) => `Suspend ${name}?`,
    description: "They will not be able to sign in until a company administrator activates the account. All open sessions are signed out.",
    label: "Suspend",
    intent: "danger",
  },
  terminate: {
    title: (name) => `Terminate ${name}?`,
    description: "Employment ends. They cannot sign in. All open sessions are signed out. A company administrator can later activate the account as a rehire.",
    label: "Terminate",
    intent: "danger",
  },
  resetPassword: {
    title: (name) => `Reset password for ${name}?`,
    description:
      "If they have email, they receive a recovery message. If they sign in with phone only, a new temporary password is shown once for you to share privately.",
    label: "Reset password",
    intent: "warning",
  },
};

function RolePicker({
  roles,
  onToggle,
}: {
  roles: CompanyStaffRole[];
  onToggle: (role: CompanyStaffRole) => void;
}) {
  return (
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
                onChange={() => onToggle(role.code)}
                className="h-4 w-4 accent-primary"
              />
              <span>{role.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function StaffFields({
  form,
  onChange,
  includeRoles,
  includeEmail = true,
  includeEmployeeId = true,
}: {
  form: StaffFormValue;
  onChange: (next: StaffFormValue) => void;
  includeRoles: boolean;
  includeEmail?: boolean;
  includeEmployeeId?: boolean;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          label="First name"
          value={form.firstName}
          onChange={(event) => onChange({ ...form, firstName: event.target.value })}
          autoComplete="off"
          required
        />
        <TextInput
          label="Last name"
          value={form.lastName}
          onChange={(event) => onChange({ ...form, lastName: event.target.value })}
          autoComplete="off"
          required
        />
        {includeEmployeeId && (
          <TextInput
            label="Employee ID"
            value={form.employeeId}
            onChange={(event) => onChange({ ...form, employeeId: event.target.value })}
            autoComplete="off"
            required
          />
        )}
        <EthiopianPhoneInput
          label="Phone"
          value={form.phone}
          onChange={(phone) => onChange({ ...form, phone })}
          required
        />
        {includeEmail && (
          <TextInput
            type="email"
            label="Email (optional)"
            value={form.email}
            onChange={(event) => onChange({ ...form, email: event.target.value })}
            autoComplete="off"
            helperText="Add an email later if this employee should receive invitations or recovery messages."
          />
        )}
        <DatePicker
          label="Employment start date"
          value={form.employmentStartDate}
          onChange={(event) =>
            onChange({ ...form, employmentStartDate: event.target.value })
          }
          required
        />
        <TextInput
          label="Department (optional)"
          value={form.department}
          onChange={(event) => onChange({ ...form, department: event.target.value })}
          autoComplete="off"
        />
        <TextInput
          label="Job title (optional)"
          value={form.jobTitle}
          onChange={(event) => onChange({ ...form, jobTitle: event.target.value })}
          autoComplete="off"
        />
        <TextInput
          label="Branch (optional)"
          value={form.branch}
          onChange={(event) => onChange({ ...form, branch: event.target.value })}
          autoComplete="off"
        />
      </div>
      {includeRoles && (
        <RolePicker
          roles={form.roles}
          onToggle={(role) => onChange({ ...form, roles: toggleRole(form.roles, role) })}
        />
      )}
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-navy/65">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-midnight">{value}</p>
    </div>
  );
}

export function CompanyStaffPanel() {
  const { showToast } = useToast();
  const actorUserId = companySessionUserId();
  const [users, setUsers] = useState<CompanyStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "All">("All");
  const [form, setForm] = useState<StaffFormValue>(emptyForm);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoles, setInviteRoles] = useState<CompanyStaffRole[]>([]);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ staff: CompanyStaff; mode: DetailMode } | null>(
    null,
  );
  const [editForm, setEditForm] = useState<StaffFormValue>(emptyForm);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ staff: CompanyStaff; kind: ConfirmKind } | null>(
    null,
  );
  const [acting, setActing] = useState(false);
  const [credentials, setCredentials] = useState<{
    name: string;
    loginId: string;
    temporaryPassword: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    listCompanyUsers()
      .then((rows) => {
        if (!active) return;
        setUsers(rows);
        setLoadError(null);
        setDetail((current) => {
          if (!current) return current;
          const next = rows.find((row) => row.id === current.staff.id);
          return next ? { ...current, staff: next } : current;
        });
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

  const filtered = useMemo(
    () => users.filter((row) => staffMatchesQuery(row, query, statusFilter)),
    [users, query, statusFilter],
  );

  function reload() {
    setReloadTick((tick) => tick + 1);
  }

  function openDetail(staff: CompanyStaff, mode: DetailMode) {
    setDetail({ staff, mode });
    setEditForm(formFromStaff(staff));
    setDetailError(null);
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    const error = validateInviteForm({ email: inviteEmail, roles: inviteRoles });
    if (error) {
      setInviteError(error);
      return;
    }
    setInviting(true);
    setInviteError(null);
    try {
      await inviteCompanyUser({
        email: inviteEmail,
        roles: inviteRoles,
      });
      showToast({
        type: "success",
        title: "Invitation sent",
        message: `${inviteEmail.trim().toLowerCase()} will get a link and a one-time code. After they accept, they can sign in.`,
      });
      setInviteEmail("");
      setInviteRoles([]);
      reload();
    } catch (caught) {
      setInviteError(nestErrorMessage(caught));
    } finally {
      setInviting(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const error = validateAddStaffForm(form);
    if (error) {
      setFormError(error);
      return;
    }
    const phone = normalizeEthiopianPhone(form.phone);
    if (!phone) {
      setFormError("Enter a valid Ethiopian phone number.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await createCompanyStaff({
        ...form,
        phone,
        email: undefined,
      });
      if (created.temporaryPassword && created.loginId) {
        setCredentials({
          name: created.fullName,
          loginId: created.loginId,
          temporaryPassword: created.temporaryPassword,
        });
        showToast({
          type: "success",
          title: "Staff is Active",
          message: "Share the phone number and temporary password privately. They must change the password at first sign-in.",
        });
      } else {
        showToast({
          type: "success",
          title: "Staff saved",
          message: `${created.fullName} is Active.`,
        });
      }
      setForm(emptyForm());
      reload();
    } catch (caught) {
      setFormError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || saving) return;
    const error = validateStaffForm(editForm, false);
    if (error) {
      setDetailError(error);
      return;
    }
    const phone = normalizeEthiopianPhone(editForm.phone);
    if (!phone) {
      setDetailError("Enter a valid Ethiopian phone number.");
      return;
    }
    setSaving(true);
    setDetailError(null);
    try {
      const updated = await updateCompanyStaff(detail.staff.id, {
        ...editForm,
        phone,
        email: editForm.email.trim() || undefined,
      });
      showToast({
        type: "success",
        title: "Staff updated",
        message: `${updated.fullName} was saved.`,
      });
      setDetail({ staff: updated, mode: "view" });
      reload();
    } catch (caught) {
      setDetailError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRoles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || saving) return;
    if (editForm.roles.length === 0) {
      setDetailError("Choose at least one role.");
      return;
    }
    setSaving(true);
    setDetailError(null);
    try {
      const updated = await changeCompanyStaffRoles(detail.staff.id, editForm.roles);
      showToast({
        type: "success",
        title: "Roles updated",
        message: `${updated.fullName} now has ${updated.roles.map(roleLabel).join(", ")}.`,
      });
      setDetail({ staff: updated, mode: "view" });
      reload();
    } catch (caught) {
      setDetailError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleResend(staff: CompanyStaff) {
    if (acting) return;
    setActing(true);
    setDetailError(null);
    try {
      const updated = await resendCompanyStaffInvitation(staff.id);
      showToast({
        type: updated.invitationStatus === "Failed" ? "error" : "success",
        title:
          updated.invitationStatus === "Failed"
            ? "Invitation could not be sent"
            : "Invitation resent",
        message:
          updated.invitationStatus === "Failed"
            ? "The previous unused invitation was cancelled. Try again after email is working."
            : `${updated.email} will get a new link and one-time code. Unused invitations were cancelled.`,
      });
      setDetail((current) =>
        current?.staff.id === updated.id ? { ...current, staff: updated } : current,
      );
      reload();
    } catch (caught) {
      setDetailError(nestErrorMessage(caught));
    } finally {
      setActing(false);
    }
  }

  async function handleConfirm() {
    if (!confirm || acting) return;
    setActing(true);
    try {
      let updated: CompanyStaff | { ok: true };
      if (confirm.kind === "activate") updated = await activateCompanyStaff(confirm.staff.id);
      else if (confirm.kind === "deactivate")
        updated = await deactivateCompanyStaff(confirm.staff.id);
      else if (confirm.kind === "suspend") updated = await suspendCompanyStaff(confirm.staff.id);
      else if (confirm.kind === "terminate")
        updated = await terminateCompanyStaff(confirm.staff.id);
      else updated = await resetCompanyStaffPassword(confirm.staff.id);

      if ("ok" in updated) {
        showToast({
          type: "success",
          title: "Password reset sent",
          message: `${confirm.staff.email} will receive a recovery email.`,
        });
      } else if (confirm.kind === "resetPassword" && updated.temporaryPassword && updated.loginId) {
        setCredentials({
          name: updated.fullName,
          loginId: updated.loginId,
          temporaryPassword: updated.temporaryPassword,
        });
        setDetail((current) =>
          current?.staff.id === updated.id ? { ...current, staff: updated } : current,
        );
      } else {
        showToast({
          type: "success",
          title: `${updated.status} — ${updated.fullName}`,
          message:
            confirm.kind === "activate"
              ? "They can sign in again."
              : "Open sessions were signed out.",
        });
        setDetail((current) =>
          current?.staff.id === updated.id ? { ...current, staff: updated } : current,
        );
      }
      setConfirm(null);
      reload();
    } catch (caught) {
      showToast({
        type: "error",
        title: "Action failed",
        message: nestErrorMessage(caught),
      });
    } finally {
      setActing(false);
    }
  }

  const columns: DataTableColumn<CompanyStaff>[] = [
    {
      key: "name",
      header: "Employee",
      sortable: true,
      sortValue: (row) => row.fullName,
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.fullName}</p>
          <p className="text-xs text-navy/65">
            {row.employeeId ?? "No employee ID"}
            {row.jobTitle ? ` · ${row.jobTitle}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (row) => row.email ?? "—",
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => row.phone ?? "—",
    },
    {
      key: "roles",
      header: "Roles",
      render: (row) => row.roles.map((role) => roleLabel(role)).join(", "),
    },
    {
      key: "status",
      header: "Account",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "invitation",
      header: "Invitation",
      render: (row) =>
        row.invitationStatus ? (
          <StatusBadge status={row.invitationStatus} />
        ) : (
          "—"
        ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => {
        const actions = staffActionAvailability(row, actorUserId);
        return (
          <div
            className="flex flex-wrap items-center justify-end gap-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            <ActionButton intent="view" size="xs" onClick={() => openDetail(row, "view")} />
            <ActionButton intent="edit" size="xs" onClick={() => openDetail(row, "edit")} />
            {actions.changeRoles && (
              <Button
                variant="outline"
                size="xs"
                leftIcon={<SlidersHorizontal className="h-3 w-3" />}
                onClick={() => openDetail(row, "roles")}
              >
                Roles
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const detailActions = detail
    ? staffActionAvailability(detail.staff, actorUserId)
    : null;
  const confirmCopy = confirm ? CONFIRM_COPY[confirm.kind] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company staff"
        description="Invite employees who have email, or add staff with no email and activate the account. You do not set employee passwords."
      />

      <form onSubmit={handleInvite} className={`${panel} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold text-midnight">Send invitation</h2>
        <p className="text-sm text-navy/70">
          For employees who have email. Enter the email, choose a role, and send the invitation. They accept it, then sign in.
        </p>
        {inviteError && <AlertBanner type="error" message={inviteError} />}
        <TextInput
          type="email"
          label="Email"
          value={inviteEmail}
          onChange={(event) => setInviteEmail(event.target.value)}
          autoComplete="off"
          required
        />
        <RolePicker
          roles={inviteRoles}
          onToggle={(role) => setInviteRoles((current) => toggleRole(current, role))}
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            loading={inviting}
            leftIcon={<Mail className="h-4 w-4" />}
          >
            Send invitation
          </Button>
        </div>
      </form>

      <form onSubmit={handleCreate} className={`${panel} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold text-midnight">Add staff</h2>
        <p className="text-sm text-navy/70">
          For employees with no email. Add their details, assign a role, and activate the account. Employee ID is assigned automatically. Share the phone login and temporary password privately.
        </p>
        {formError && <AlertBanner type="error" message={formError} />}
        <StaffFields
          form={form}
          onChange={setForm}
          includeRoles
          includeEmail={false}
          includeEmployeeId={false}
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            loading={saving && !detail}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            Add and activate
          </Button>
        </div>
      </form>

      <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <label className="mb-1.5 block text-xs font-semibold text-navy">Search</label>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search name, email, employee ID, or phone..."
          />
        </div>
        <div className="md:col-span-4">
          <SelectDropdown
            label="Account status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as AccountStatus | "All")
            }
            options={STATUS_FILTERS}
          />
        </div>
      </div>

      {loadError && <AlertBanner type="error" message={loadError} />}
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(user) => user.id}
        loading={loading}
        emptyTitle={users.length === 0 ? "No staff yet" : "No matching staff"}
        emptyDescription={
          users.length === 0
            ? "Added employees appear here."
            : "Adjust your search or status filter."
        }
        onRowClick={(row) => openDetail(row, "view")}
      />

      {detail && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
          onClick={() => setDetail(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-navy/10 pb-3">
              <div>
                <h2 className="text-lg font-bold text-navy">
                  {detail.mode === "roles"
                    ? `Change roles — ${detail.staff.fullName}`
                    : detail.mode === "edit"
                      ? `Edit ${detail.staff.fullName}`
                      : detail.staff.fullName}
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StatusBadge status={detail.staff.status} />
                  {detail.staff.invitationStatus && (
                    <StatusBadge status={detail.staff.invitationStatus} />
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailError && <AlertBanner type="error" message={detailError} />}

            {detail.mode === "view" && detailActions && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow label="Employee ID" value={detail.staff.employeeId ?? "—"} />
                  <DetailRow label="Email" value={detail.staff.email ?? "—"} />
                  <DetailRow label="Phone" value={detail.staff.phone ?? "—"} />
                  <DetailRow
                    label="Employment start"
                    value={detail.staff.employmentStartDate ?? "—"}
                  />
                  <DetailRow label="Department" value={detail.staff.department || "—"} />
                  <DetailRow label="Job title" value={detail.staff.jobTitle || "—"} />
                  <DetailRow label="Branch" value={detail.staff.branch || "—"} />
                  <DetailRow
                    label="Roles"
                    value={detail.staff.roles.map(roleLabel).join(", ") || "—"}
                  />
                </div>
                <div className="flex flex-wrap gap-2 border-t border-navy/10 pt-3">
                  <ActionButton intent="edit" onClick={() => openDetail(detail.staff, "edit")} />
                  {detailActions.changeRoles && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                      onClick={() => openDetail(detail.staff, "roles")}
                    >
                      Change roles
                    </Button>
                  )}
                  {detail.staff.status === "Invited" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!detailActions.resendInvitation || acting}
                      title={
                        detail.staff.email
                          ? undefined
                          : "Add an email address before sending an invitation."
                      }
                      onClick={() => handleResend(detail.staff)}
                    >
                      Resend invitation
                    </Button>
                  )}
                  {detailActions.resetPassword && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setConfirm({ staff: detail.staff, kind: "resetPassword" })
                      }
                    >
                      {detail.staff.email ? "Reset password" : "New temporary password"}
                    </Button>
                  )}
                  {detailActions.activate && (
                    <ActionButton
                      intent="approve"
                      onClick={() => setConfirm({ staff: detail.staff, kind: "activate" })}
                    >
                      Activate
                    </ActionButton>
                  )}
                  {detailActions.deactivate && (
                    <Button
                      variant="warning"
                      size="sm"
                      onClick={() =>
                        setConfirm({ staff: detail.staff, kind: "deactivate" })
                      }
                    >
                      Deactivate
                    </Button>
                  )}
                  {detailActions.suspend && (
                    <ActionButton
                      intent="reject"
                      onClick={() => setConfirm({ staff: detail.staff, kind: "suspend" })}
                    >
                      Suspend
                    </ActionButton>
                  )}
                  {detailActions.terminate && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        setConfirm({ staff: detail.staff, kind: "terminate" })
                      }
                    >
                      Terminate
                    </Button>
                  )}
                </div>
              </>
            )}

            {detail.mode === "edit" && (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <StaffFields form={editForm} onChange={setEditForm} includeRoles={false} />
                <div className="flex justify-end gap-2 border-t border-navy/10 pt-3">
                  <ActionButton intent="cancel" onClick={() => setDetail(null)} />
                  <ActionButton intent="save" type="submit" loading={saving}>
                    Save
                  </ActionButton>
                </div>
              </form>
            )}

            {detail.mode === "roles" && (
              <form onSubmit={handleSaveRoles} className="space-y-4">
                <RolePicker
                  roles={editForm.roles}
                  onToggle={(role) =>
                    setEditForm((current) => ({
                      ...current,
                      roles: toggleRole(current.roles, role),
                    }))
                  }
                />
                <div className="flex justify-end gap-2 border-t border-navy/10 pt-3">
                  <ActionButton intent="cancel" onClick={() => setDetail(null)} />
                  <ActionButton intent="save" type="submit" loading={saving}>
                    Save roles
                  </ActionButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm && confirmCopy ? confirmCopy.title(confirm.staff.fullName) : ""}
        description={confirmCopy?.description ?? ""}
        confirmLabel={confirmCopy?.label}
        intent={confirmCopy?.intent ?? "primary"}
        loading={acting}
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />

      {credentials && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
          onClick={() => setCredentials(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-navy">Share these sign-in details once</h2>
            <p className="text-sm text-navy/75">
              Give {credentials.name} their phone login and temporary password on a private
              channel. This password will not be shown again.
            </p>
            <div className="space-y-3 rounded-2xl border border-navy/10 bg-page p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy/65">
                Login ID (phone)
              </p>
              <p className="font-mono text-sm font-semibold text-midnight">{credentials.loginId}</p>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy/65">
                Temporary password
              </p>
              <p className="font-mono text-sm font-semibold text-midnight">
                {credentials.temporaryPassword}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(
                    `Login: ${credentials.loginId}\nTemporary password: ${credentials.temporaryPassword}`,
                  );
                  showToast({
                    type: "success",
                    title: "Copied",
                    message: "Paste this only in a private message.",
                  });
                }}
              >
                Copy
              </Button>
              <Button variant="primary" size="sm" onClick={() => setCredentials(null)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
