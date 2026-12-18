import { nestFetch } from "@/app/lib/nest-fetch";

export type NestBillingPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPriceEtb: number;
  yearlyPriceEtb: number;
  companyLimit: number | null;
  maxCustomers: number | null;
  maxUsers: number | null;
  maxClaimsPerMonth: number | null;
  features: string[];
  active: boolean;
  updatedAt: string;
};

export type NestInvoice = {
  id: string;
  referenceNumber: string;
  amount: string;
  currency: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  paidAt: string | null;
  railProvider: string | null;
  railReference: string | null;
  failureReason: string | null;
  createdAt: string;
};

export type NestSubscription = {
  id: string;
  companyId: string;
  companyName: string;
  companyStatus: string;
  planCode: string;
  planName: string;
  status: string;
  billingPeriod: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  startedAt: string;
  updatedAt: string;
  invoices: NestInvoice[];
};

export type NestUsage = {
  companyId: string;
  planCode: string;
  periodStart: string;
  counts: {
    users: number;
    customers: number;
    vehicles: number;
    policies: number;
    claimsThisMonth: number;
    accidentsThisMonth: number;
  };
  limits: {
    maxUsers: number | null;
    maxCustomers: number | null;
    maxClaimsPerMonth: number | null;
    companyLimit: number | null;
  };
  overage: {
    users: boolean;
    customers: boolean;
    claims: boolean;
  };
};

export type NestSupportMessage = {
  id: string;
  authorKind: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export type NestSupportTicket = {
  id: string;
  referenceNumber: string;
  companyId: string;
  companyName: string;
  subject: string;
  status: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
  messages: NestSupportMessage[];
};

export type UpsertPlanInput = {
  id?: string;
  code: string;
  name: string;
  description?: string;
  monthlyPriceEtb: number;
  yearlyPriceEtb: number;
  companyLimit?: number | null;
  features?: string[];
  active?: boolean;
};

const PLANS = "/api/v1/platform/plans";
const SUBSCRIPTIONS = "/api/v1/platform/subscriptions";
const PLATFORM_TICKETS = "/api/v1/platform/support-tickets";
const COMPANY_BILLING = "/api/v1/company/billing";
const COMPANY_TICKETS = "/api/v1/company/support-tickets";

export function nestListPlans(): Promise<NestBillingPlan[]> {
  return nestFetch<NestBillingPlan[]>(PLANS);
}

export function nestUpsertPlan(input: UpsertPlanInput): Promise<NestBillingPlan> {
  return nestFetch<NestBillingPlan>(PLANS, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function nestSetPlanActive(id: string, active: boolean): Promise<NestBillingPlan> {
  return nestFetch<NestBillingPlan>(`${PLANS}/${id}/active`, {
    method: "PATCH",
    body: JSON.stringify({ active }),
  });
}

export function nestDeletePlan(id: string): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>(`${PLANS}/${id}`, { method: "DELETE" });
}

export function nestListSubscriptions(): Promise<NestSubscription[]> {
  return nestFetch<NestSubscription[]>(SUBSCRIPTIONS);
}

export function nestUpdateSubscription(
  companyId: string,
  body: { planCode?: string; billingPeriod?: string; status?: string }
): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function nestChargeSubscription(companyId: string): Promise<NestInvoice> {
  return nestFetch<NestInvoice>(`${SUBSCRIPTIONS}/${companyId}/charge`, {
    method: "POST",
  });
}

export function nestCompanyUsage(companyId: string): Promise<NestUsage> {
  return nestFetch<NestUsage>(`/api/v1/platform/companies/${companyId}/usage`);
}

export function nestListPlatformTickets(): Promise<NestSupportTicket[]> {
  return nestFetch<NestSupportTicket[]>(PLATFORM_TICKETS);
}

export function nestReplyPlatformTicket(
  id: string,
  message: string,
  status?: string
): Promise<NestSupportTicket> {
  return nestFetch<NestSupportTicket>(`${PLATFORM_TICKETS}/${id}/replies`, {
    method: "POST",
    body: JSON.stringify(status ? { message, status } : { message }),
  });
}

export function nestCompanyBilling(): Promise<{
  subscription: NestSubscription;
  usage: NestUsage;
}> {
  return nestFetch(COMPANY_BILLING);
}

export function nestListCompanyTickets(): Promise<NestSupportTicket[]> {
  return nestFetch<NestSupportTicket[]>(COMPANY_TICKETS);
}

export function nestCreateCompanyTicket(
  subject: string,
  message: string
): Promise<NestSupportTicket> {
  return nestFetch<NestSupportTicket>(COMPANY_TICKETS, {
    method: "POST",
    body: JSON.stringify({ subject, message }),
  });
}

export function nestReplyCompanyTicket(
  id: string,
  message: string,
  status?: string
): Promise<NestSupportTicket> {
  return nestFetch<NestSupportTicket>(`${COMPANY_TICKETS}/${id}/replies`, {
    method: "POST",
    body: JSON.stringify(status ? { message, status } : { message }),
  });
}

export const TICKET_STATUS_LABEL: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  WAITING_FOR_COMPANY: "Waiting for Company",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export const TICKET_STATUS_API: Record<string, string> = {
  Open: "OPEN",
  "In Progress": "IN_PROGRESS",
  "Waiting for Company": "WAITING_FOR_COMPANY",
  Resolved: "RESOLVED",
  Closed: "CLOSED",
};

export function ticketStatusLabel(status: string): string {
  return TICKET_STATUS_LABEL[status] ?? status;
}

export const SUBSCRIPTION_STATUS_LABEL: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Current",
  PAST_DUE: "Past Due",
  CANCELED: "Cancelled",
};

export function subscriptionStatusLabel(status: string): string {
  return SUBSCRIPTION_STATUS_LABEL[status] ?? status;
}

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  OPEN: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  VOID: "Cancelled",
};

export function invoiceStatusLabel(status: string): string {
  return INVOICE_STATUS_LABEL[status] ?? status;
}

const PLAN_LABEL: Record<string, "Starter" | "Professional" | "Enterprise"> = {
  starter: "Starter",
  professional: "Professional",
  enterprise: "Enterprise",
};

export function planDisplayName(code: string): "Starter" | "Professional" | "Enterprise" {
  return PLAN_LABEL[code.trim().toLowerCase()] ?? "Professional";
}
