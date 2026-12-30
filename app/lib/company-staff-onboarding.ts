import { isValidEmail, normalizeEthiopianPhone } from "@/app/lib/auth-core";
import type { CompanyStaffRole } from "@/app/lib/company-users-api";

export function validateInviteForm(input: {
  email: string;
  roles: readonly CompanyStaffRole[] | readonly string[];
}): string | null {
  if (!input.email.trim()) {
    return "Enter the employee's email address.";
  }
  if (!isValidEmail(input.email)) {
    return "Enter a valid email address.";
  }
  if (input.roles.length === 0) {
    return "Choose at least one role.";
  }
  return null;
}

export function validateAddStaffForm(input: {
  firstName: string;
  lastName: string;
  employeeId?: string;
  phone: string;
  email?: string;
  employmentStartDate: string;
  roles: readonly CompanyStaffRole[] | readonly string[];
}): string | null {
  if (input.email?.trim()) {
    return "Employees with email are invited. Use Send invitation.";
  }
  if (!input.firstName.trim() || !input.lastName.trim()) {
    return "Enter the employee's first and last name.";
  }
  if (!normalizeEthiopianPhone(input.phone)) {
    return "Enter a valid Ethiopian phone number.";
  }
  if (!input.employmentStartDate) {
    return "Choose the employment start date.";
  }
  if (input.roles.length === 0) {
    return "Choose at least one role.";
  }
  return null;
}
