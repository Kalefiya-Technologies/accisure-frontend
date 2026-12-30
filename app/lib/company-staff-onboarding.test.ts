import { expect, test } from "vitest";
import {
  validateAddStaffForm,
  validateInviteForm,
} from "./company-staff-onboarding";

test("invitation requires a valid email and at least one role", () => {
  expect(validateInviteForm({ email: "", roles: ["INSURANCE_OFFICER"] })).toBe(
    "Enter the employee's email address.",
  );
  expect(
    validateInviteForm({ email: "not-an-email", roles: ["INSURANCE_OFFICER"] }),
  ).toBe("Enter a valid email address.");
  expect(validateInviteForm({ email: "officer@insurer.et", roles: [] })).toBe(
    "Choose at least one role.",
  );
  expect(
    validateInviteForm({
      email: " officer@insurer.et ",
      roles: ["INSURANCE_OFFICER"],
    }),
  ).toBeNull();
});

test("add staff is for employees with no email and requires phone plus a role", () => {
  const base = {
    firstName: "Sara",
    lastName: "Bekele",
    phone: "0911000001",
    employmentStartDate: "2026-01-15",
    roles: ["INSURANCE_OFFICER"] as const,
  };

  expect(validateAddStaffForm({ ...base, email: "sara@insurer.et" })).toBe(
    "Employees with email are invited. Use Send invitation.",
  );
  expect(validateAddStaffForm({ ...base, phone: "" })).toBe(
    "Enter a valid Ethiopian phone number.",
  );
  expect(validateAddStaffForm({ ...base, roles: [] })).toBe(
    "Choose at least one role.",
  );
  expect(validateAddStaffForm({ ...base, employeeId: "" })).toBeNull();
  expect(validateAddStaffForm(base)).toBeNull();
});
