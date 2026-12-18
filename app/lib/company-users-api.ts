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
  { code: "TRAFFIC_POLICE", label: "Traffic Police" },
  { code: "COMPANY_ADMIN", label: "Company Administrator" },
] as const;

export type CompanyStaffRole = (typeof COMPANY_STAFF_ROLES)[number]["code"];

export type CompanyUser = {
  id: string;
  email: string;
  phone: string | null;
  status: "PENDING" | "ACTIVE" | "SUSPENDED";
  roles: string[];
  createdAt: string;
};

const ROLE_LABELS = new Map<string, string>([
  ...COMPANY_STAFF_ROLES.map((role) => [role.code, role.label] as const),
  ["COMPANY_STAFF", "Company staff"],
]);

export function roleLabel(code: string): string {
  return ROLE_LABELS.get(code) ?? code;
}

const USERS = "/api/v1/company/users";

export function listCompanyUsers(): Promise<CompanyUser[]> {
  return nestFetch<CompanyUser[]>(USERS);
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
