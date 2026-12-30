import { decodeAccessToken, loadBackendTokens } from "@/app/lib/backend-session";
import { nestFetch } from "@/app/lib/nest-fetch";

export const COMPANY_STAFF_ROLES = [
  { code: "INSURANCE_OFFICER", label: "Insurance Officer" },
  { code: "UNDERWRITER", label: "Underwriter" },
  { code: "SURVEYOR", label: "Surveyor" },
  { code: "CLAIMS_FRAUD_INVESTIGATOR", label: "Claims Fraud Investigator" },
  { code: "PAYMENT_ADMINISTRATOR", label: "Payment Administrator" },
  { code: "SETTLEMENT_APPROVER", label: "Settlement Approver" },
  { code: "CUSTOMER_SERVICE", label: "Customer Service" },
  { code: "AUDITOR", label: "Auditor" },
  { code: "MANAGEMENT", label: "Management" },
  { code: "RECOVERY_OFFICER", label: "Recovery Officer" },
  { code: "TENDER_OFFICER", label: "Tender Officer" },
  { code: "COMPANY_ADMIN", label: "Company Administrator" },
] as const;

export type CompanyStaffRole = (typeof COMPANY_STAFF_ROLES)[number]["code"];

export const ACCOUNT_STATUSES = [
  "Invited",
  "Active",
  "Inactive",
  "Suspended",
  "Terminated",
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const INVITATION_STATUSES = [
  "Pending",
  "Sent",
  "Accepted",
  "Expired",
  "Cancelled",
  "Failed",
] as const;

export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export type CompanyStaff = {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  employeeId: string | null;
  department: string;
  jobTitle: string;
  branch: string;
  employmentStartDate: string | null;
  terminatedAt: string | null;
  roles: string[];
  status: AccountStatus;
  invitationStatus: InvitationStatus | null;
  mustChangePassword: boolean;
  loginId?: string | null;
  temporaryPassword?: string;
  createdAt: string;
  updatedAt: string;
};

/** @deprecated Use CompanyStaff. Kept for invite-only callers. */
export type CompanyUser = CompanyStaff;

export type CreateCompanyStaffInput = {
  firstName: string;
  lastName: string;
  employeeId?: string;
  phone: string;
  email?: string;
  department?: string;
  jobTitle?: string;
  branch?: string;
  employmentStartDate: string;
  roles: CompanyStaffRole[];
};

export type UpdateCompanyStaffInput = Partial<
  Omit<CreateCompanyStaffInput, "roles">
>;

export type StaffActionAvailability = {
  view: boolean;
  edit: boolean;
  changeRoles: boolean;
  activate: boolean;
  deactivate: boolean;
  suspend: boolean;
  terminate: boolean;
  resendInvitation: boolean;
  resetPassword: boolean;
};

const ROLE_LABELS = new Map<string, string>([
  ...COMPANY_STAFF_ROLES.map((role) => [role.code, role.label] as const),
  ["COMPANY_STAFF", "Company staff"],
]);

export function roleLabel(code: string): string {
  return ROLE_LABELS.get(code) ?? code;
}

export function companySessionUserId(): string | null {
  const session = loadBackendTokens();
  if (!session) return null;
  return decodeAccessToken(session.accessToken)?.sub ?? null;
}

export function canActivate(status: AccountStatus): boolean {
  return status === "Inactive" || status === "Suspended" || status === "Terminated";
}

export function canDeactivate(status: AccountStatus): boolean {
  return status === "Active";
}

export function canSuspend(status: AccountStatus): boolean {
  return status === "Active" || status === "Inactive" || status === "Invited";
}

export function canTerminate(status: AccountStatus): boolean {
  return status !== "Terminated";
}

export function canResendInvitation(
  status: AccountStatus,
  invitation: InvitationStatus | null,
): boolean {
  if (status !== "Invited") return false;
  return invitation !== "Accepted";
}

export function staffActionAvailability(
  staff: Pick<CompanyStaff, "id" | "email" | "status" | "invitationStatus">,
  actorUserId: string | null,
): StaffActionAvailability {
  const self = Boolean(actorUserId) && actorUserId === staff.id;
  return {
    view: true,
    edit: true,
    changeRoles: !self,
    activate: !self && canActivate(staff.status),
    deactivate: !self && canDeactivate(staff.status),
    suspend: !self && canSuspend(staff.status),
    terminate: !self && canTerminate(staff.status),
    resendInvitation:
      canResendInvitation(staff.status, staff.invitationStatus) &&
      Boolean(staff.email),
    resetPassword: staff.status === "Active",
  };
}

export function staffMatchesQuery(
  staff: CompanyStaff,
  query: string,
  statusFilter: AccountStatus | "All",
): boolean {
  if (statusFilter !== "All" && staff.status !== statusFilter) return false;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [
    staff.fullName,
    staff.firstName,
    staff.lastName,
    staff.email,
    staff.employeeId,
    staff.phone,
    staff.jobTitle,
    staff.department,
    staff.branch,
    ...staff.roles.map(roleLabel),
  ]
    .filter((value): value is string => Boolean(value))
    .some((value) => value.toLowerCase().includes(needle));
}

export function createCompanyStaffBody(input: CreateCompanyStaffInput) {
  const email = input.email?.trim();
  const department = input.department?.trim();
  const jobTitle = input.jobTitle?.trim();
  const branch = input.branch?.trim();
  return {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    phone: input.phone.trim(),
    ...(email ? { email } : {}),
    ...(department ? { department } : {}),
    ...(jobTitle ? { jobTitle } : {}),
    ...(branch ? { branch } : {}),
    employmentStartDate: input.employmentStartDate,
    roles: input.roles,
  };
}

export function updateCompanyStaffBody(input: UpdateCompanyStaffInput) {
  const body: Record<string, string> = {};
  const assign = (key: keyof UpdateCompanyStaffInput, value: string | undefined) => {
    if (value === undefined) return;
    const trimmed = value.trim();
    if (key === "email" && !trimmed) return;
    body[key] = trimmed;
  };
  assign("firstName", input.firstName);
  assign("lastName", input.lastName);
  assign("employeeId", input.employeeId);
  assign("phone", input.phone);
  assign("email", input.email);
  assign("department", input.department);
  assign("jobTitle", input.jobTitle);
  assign("branch", input.branch);
  assign("employmentStartDate", input.employmentStartDate);
  return body;
}

const USERS = "/api/v1/company/users";

export function listCompanyUsers(): Promise<CompanyStaff[]> {
  return nestFetch<CompanyStaff[]>(USERS);
}

export function getCompanyStaff(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}`);
}

export function createCompanyStaff(
  input: CreateCompanyStaffInput,
): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(USERS, {
    method: "POST",
    body: JSON.stringify(createCompanyStaffBody(input)),
  });
}

export function updateCompanyStaff(
  id: string,
  input: UpdateCompanyStaffInput,
): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updateCompanyStaffBody(input)),
  });
}

export function changeCompanyStaffRoles(
  id: string,
  roles: CompanyStaffRole[],
): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/roles`, {
    method: "PATCH",
    body: JSON.stringify({ roles }),
  });
}

export function deactivateCompanyStaff(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/deactivate`, { method: "POST" });
}

export function activateCompanyStaff(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/activate`, { method: "POST" });
}

export function suspendCompanyStaff(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/suspend`, { method: "PATCH" });
}

export function terminateCompanyStaff(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/terminate`, { method: "POST" });
}

export function resendCompanyStaffInvitation(id: string): Promise<CompanyStaff> {
  return nestFetch<CompanyStaff>(`${USERS}/${id}/invitations/resend`, {
    method: "POST",
  });
}

export function resetCompanyStaffPassword(
  id: string,
): Promise<{ ok: true } | CompanyStaff> {
  return nestFetch<{ ok: true } | CompanyStaff>(`${USERS}/${id}/password-reset`, {
    method: "POST",
  });
}

export function inviteCompanyUser(input: {
  email: string;
  phone?: string;
  roles: CompanyStaffRole[];
}): Promise<{ userId: string }> {
  return nestFetch<{ userId: string }>(`${USERS}/invite`, {
    method: "POST",
    body: JSON.stringify({
      email: input.email.trim(),
      phone: input.phone?.trim() || undefined,
      roles: input.roles,
    }),
  });
}
