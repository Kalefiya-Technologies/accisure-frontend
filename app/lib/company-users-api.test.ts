import { beforeEach, expect, test, vi } from "vitest";

const nest = vi.hoisted(() => ({ nestFetch: vi.fn() }));
const session = vi.hoisted(() => ({
  loadBackendTokens: vi.fn(),
  decodeAccessToken: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);
vi.mock("@/app/lib/backend-session", () => session);

import {
  COMPANY_STAFF_ROLES,
  activateCompanyStaff,
  canActivate,
  canDeactivate,
  canResendInvitation,
  canSuspend,
  canTerminate,
  changeCompanyStaffRoles,
  companySessionUserId,
  createCompanyStaff,
  createCompanyStaffBody,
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
  type CompanyStaff,
} from "./company-users-api";

function staff(overrides: Partial<CompanyStaff> = {}): CompanyStaff {
  return {
    id: "staff-1",
    email: "sara@insurer.et",
    phone: "+251911000001",
    firstName: "Sara",
    lastName: "Bekele",
    fullName: "Sara Bekele",
    employeeId: "EMP-001",
    department: "Claims",
    jobTitle: "Officer",
    branch: "Bole",
    employmentStartDate: "2026-01-15",
    terminatedAt: null,
    roles: ["INSURANCE_OFFICER"],
    status: "Invited",
    invitationStatus: "Pending",
    mustChangePassword: false,
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  session.loadBackendTokens.mockReturnValue({ accessToken: "token" });
  session.decodeAccessToken.mockReturnValue({ sub: "admin-1", portal: "COMPANY" });
});

test("lists the company's users", async () => {
  nest.nestFetch.mockResolvedValue([]);

  await expect(listCompanyUsers()).resolves.toEqual([]);
  expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/users");
});

test("creates staff and omits a blank email so the row can stay Invited", async () => {
  expect(
    createCompanyStaffBody({
      firstName: " Sara ",
      lastName: " Bekele ",
      phone: " 0911000001 ",
      email: "  ",
      department: "",
      employmentStartDate: "2026-01-15",
      roles: ["INSURANCE_OFFICER"],
    }),
  ).toEqual({
    firstName: "Sara",
    lastName: "Bekele",
    phone: "0911000001",
    employmentStartDate: "2026-01-15",
    roles: ["INSURANCE_OFFICER"],
  });

  nest.nestFetch.mockResolvedValue(staff({ email: null }));
  await createCompanyStaff({
    firstName: "Sara",
    lastName: "Bekele",
    phone: "0911000001",
    employmentStartDate: "2026-01-15",
    roles: ["INSURANCE_OFFICER"],
  });
  const [path, init] = nest.nestFetch.mock.calls[0];
  expect(path).toBe("/api/v1/company/users");
  expect(init.method).toBe("POST");
  const posted = JSON.parse(init.body);
  expect(posted).not.toHaveProperty("email");
  expect(posted).not.toHaveProperty("employeeId");
});

test("invites with trimmed contact details and the chosen roles only", async () => {
  nest.nestFetch.mockResolvedValue({ userId: "user-1" });

  await expect(
    inviteCompanyUser({
      email: "  officer@example.com ",
      phone: " ",
      roles: ["INSURANCE_OFFICER", "UNDERWRITER"],
    }),
  ).resolves.toEqual({ userId: "user-1" });

  const [path, init] = nest.nestFetch.mock.calls[0];
  expect(path).toBe("/api/v1/company/users/invite");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({
    email: "officer@example.com",
    roles: ["INSURANCE_OFFICER", "UNDERWRITER"],
  });
});

test("calls the staff action endpoints", async () => {
  nest.nestFetch.mockResolvedValue(staff({ status: "Active" }));

  await updateCompanyStaff("staff-1", { department: " Underwriting " });
  await changeCompanyStaffRoles("staff-1", ["UNDERWRITER"]);
  await deactivateCompanyStaff("staff-1");
  await activateCompanyStaff("staff-1");
  await suspendCompanyStaff("staff-1");
  await terminateCompanyStaff("staff-1");
  await resendCompanyStaffInvitation("staff-1");
  await resetCompanyStaffPassword("staff-1");

  const calls = nest.nestFetch.mock.calls.map(([path, init]) => [
    path,
    init.method,
  ]);
  expect(calls).toEqual([
    ["/api/v1/company/users/staff-1", "PATCH"],
    ["/api/v1/company/users/staff-1/roles", "PATCH"],
    ["/api/v1/company/users/staff-1/deactivate", "POST"],
    ["/api/v1/company/users/staff-1/activate", "POST"],
    ["/api/v1/company/users/staff-1/suspend", "PATCH"],
    ["/api/v1/company/users/staff-1/terminate", "POST"],
    ["/api/v1/company/users/staff-1/invitations/resend", "POST"],
    ["/api/v1/company/users/staff-1/password-reset", "POST"],
  ]);
  expect(JSON.parse(nest.nestFetch.mock.calls[0][1].body)).toEqual({
    department: "Underwriting",
  });
});

test("labels the invitable roles and keeps legacy staff readable", () => {
  expect(COMPANY_STAFF_ROLES.map((role) => role.code)).not.toContain("VEHICLE_OWNER");
  expect(COMPANY_STAFF_ROLES.map((role) => role.code)).not.toContain("COMPANY_STAFF");
  expect(roleLabel("UNDERWRITER")).toBe("Underwriter");
  expect(roleLabel("COMPANY_STAFF")).toBe("Company staff");
});

test("restricts activate, deactivate, suspend, terminate and resend", () => {
  expect(canActivate("Inactive")).toBe(true);
  expect(canActivate("Invited")).toBe(false);
  expect(canDeactivate("Active")).toBe(true);
  expect(canDeactivate("Invited")).toBe(false);
  expect(canSuspend("Invited")).toBe(true);
  expect(canTerminate("Terminated")).toBe(false);
  expect(canResendInvitation("Invited", "Failed")).toBe(true);
  expect(canResendInvitation("Active", "Accepted")).toBe(false);
});

test("hides self-destructive actions and resend without email", () => {
  expect(
    staffActionAvailability(staff({ id: "admin-1", status: "Active" }), "admin-1"),
  ).toMatchObject({
    changeRoles: false,
    deactivate: false,
    suspend: false,
    terminate: false,
    activate: false,
  });
  expect(
    staffActionAvailability(staff({ email: null, invitationStatus: "Pending" }), "admin-1"),
  ).toMatchObject({ resendInvitation: false, resetPassword: false });
  expect(
    staffActionAvailability(staff({ email: null, status: "Active" }), "admin-1"),
  ).toMatchObject({ resetPassword: true });
  expect(
    staffActionAvailability(
      staff({ status: "Active", invitationStatus: null }),
      "admin-1",
    ),
  ).toMatchObject({ resetPassword: true, resendInvitation: false, deactivate: true });
});

test("filters staff by query and account status", () => {
  const row = staff();
  expect(staffMatchesQuery(row, "sara", "All")).toBe(true);
  expect(staffMatchesQuery(row, "EMP-001", "Invited")).toBe(true);
  expect(staffMatchesQuery(row, "sara", "Active")).toBe(false);
  expect(staffMatchesQuery(row, "unknown", "All")).toBe(false);
});

test("reads the signed-in company user id from the access token", () => {
  expect(companySessionUserId()).toBe("admin-1");
});
