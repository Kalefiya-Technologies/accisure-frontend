import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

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
  maxVehicles: number | null;
  maxPolicies: number | null;
  maxBranches?: number | null;
  maxStorageMb?: number | null;
  modules?: string[];
  supportLevel?: string;
  trialEligible?: boolean;
  publicCatalog?: boolean;
  trialDays: number;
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
  dueDate: string | null;
  subtotal: string;
  taxAmount: string;
  taxRateBps: number;
  companyName: string;
  companyTin: string;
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
  cancelRequestedAt?: string | null;
  graceEndsAt?: string | null;
  pendingPlanCode?: string | null;
  pendingPlanName?: string | null;
  pendingChange?: {
    extraUsers?: number;
    extraBranches?: number;
    modules?: string[];
    note?: string;
    effective?: "IMMEDIATE" | "NEXT_CYCLE";
  };
  canceledAt: string | null;
  startedAt: string;
  updatedAt: string;
  endsAt?: string | null;
  daysRemaining?: number | null;
  hoursRemaining?: number | null;
  displayStatus?: string;
  nextPaymentAt?: string | null;
  currency?: string;
  agreedMonthlyPriceEtb?: number | null;
  agreedYearlyPriceEtb?: number | null;
  enabledModules?: string[];
  invoices: NestInvoice[];
  history?: NestSubscriptionHistory[];
  payments?: NestSubscriptionPayment[];
};

export type NestUsage = {
  companyId: string;
  planCode: string;
  periodStart: string;
  counts?: {
    users: number;
    customers: number;
    vehicles: number;
    policies: number;
    claimsThisMonth: number;
    accidentsThisMonth: number;
  };
  limits?: {
    maxUsers: number | null;
    maxCustomers: number | null;
    maxClaimsPerMonth: number | null;
    maxVehicles: number | null;
    maxPolicies: number | null;
    maxBranches?: number | null;
    maxStorageMb?: number | null;
    companyLimit: number | null;
  };
  overage?: {
    users: boolean;
    customers: boolean;
    claims: boolean;
    vehicles?: boolean;
    policies?: boolean;
  };
  meters?: {
    users: NestUsageMeter;
    customers: NestUsageMeter;
    vehicles: NestUsageMeter;
    policies: NestUsageMeter;
    claims: NestUsageMeter;
    branches?: NestUsageMeter;
  };
};

export type NestUsageMeter = {
  used: number;
  limit: number | null;
  remaining: number | null;
  percent: number | null;
  warning: "ok" | "approaching" | "reached" | "unlimited";
  overage: boolean;
};

export type NestSubscriptionHistory = {
  id: string;
  kind: string;
  fromPlanCode: string | null;
  toPlanCode: string | null;
  note: string;
  createdAt: string;
};

export type NestSubscriptionPayment = {
  id: string;
  channel: string;
  status: string;
  amount: string;
  txRef: string | null;
  bankReference: string | null;
  createdAt: string;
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
  maxUsers?: number | null;
  maxCustomers?: number | null;
  maxClaimsPerMonth?: number | null;
  maxVehicles?: number | null;
  maxPolicies?: number | null;
  maxBranches?: number | null;
  maxStorageMb?: number | null;
  modules?: string[];
  supportLevel?: string;
  trialEligible?: boolean;
  publicCatalog?: boolean;
  trialDays?: number;
  features?: string[];
  active?: boolean;
};

const PLANS = "/api/v1/platform/plans";
const SUBSCRIPTIONS = "/api/v1/platform/subscriptions";
const PLATFORM_TAX = "/api/v1/platform/billing/tax";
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
  body: {
    planCode?: string;
    billingPeriod?: string;
    status?: string;
    agreedMonthlyPriceEtb?: number | null;
    agreedYearlyPriceEtb?: number | null;
    maxUsersOverride?: number | null;
    maxCustomersOverride?: number | null;
    maxVehiclesOverride?: number | null;
    maxPoliciesOverride?: number | null;
    maxClaimsOverride?: number | null;
    maxBranchesOverride?: number | null;
    enabledModules?: string[];
  }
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
  plans?: NestBillingPlan[];
  tax?: { taxRateBps: number | null };
  paymentChannels?: {
    bankTransfer: boolean;
    chapa: boolean;
    telebirr: boolean;
  };
}> {
  return nestFetch(COMPANY_BILLING);
}

export function nestRequestPlanChange(
  planCode: string,
  billingPeriod?: string,
  effective?: "IMMEDIATE" | "NEXT_CYCLE"
): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${COMPANY_BILLING}/plan-change`, {
    method: "POST",
    body: JSON.stringify({
      planCode,
      ...(billingPeriod ? { billingPeriod } : {}),
      ...(effective ? { effective } : {}),
    }),
  });
}

export function nestRequestCapacityChange(input: {
  extraUsers?: number;
  extraBranches?: number;
  modules?: string[];
  note?: string;
  effective?: "IMMEDIATE" | "NEXT_CYCLE";
}): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${COMPANY_BILLING}/capacity`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function nestRequestCancel(): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${COMPANY_BILLING}/cancel`, { method: "POST" });
}

export function nestPayInvoice(
  invoiceId: string,
  channel: "CHAPA" | "TELEBIRR"
): Promise<NestInvoice & { checkoutUrl?: string | null }> {
  return nestFetch(`${COMPANY_BILLING}/invoices/${invoiceId}/pay`, {
    method: "POST",
    body: JSON.stringify({ channel }),
  });
}

export function nestSubmitBankTransfer(
  invoiceId: string,
  bankReference: string,
  evidence: File
): Promise<NestInvoice> {
  const form = new FormData();
  form.append("bankReference", bankReference);
  form.append("file", evidence, evidence.name);
  return nestFetch(`${COMPANY_BILLING}/invoices/${invoiceId}/bank-transfer`, {
    method: "POST",
    body: form,
  });
}

export function nestVerifyBankPayment(invoiceId: string): Promise<NestInvoice> {
  return nestFetch(`/api/v1/platform/billing/invoices/${invoiceId}/verify-bank`, {
    method: "POST",
  });
}

export function nestRejectBankPayment(invoiceId: string, reason: string): Promise<NestInvoice> {
  return nestFetch(`/api/v1/platform/billing/invoices/${invoiceId}/reject-bank`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function nestRefundPayment(invoiceId: string, reason: string): Promise<NestInvoice> {
  return nestFetch(`/api/v1/platform/billing/invoices/${invoiceId}/refund`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function nestRequestRenewal(): Promise<NestInvoice> {
  return nestFetch(`${COMPANY_BILLING}/renew`, { method: "POST" });
}

export function nestListPlatformPayments(): Promise<NestPlatformPayment[]> {
  return nestFetch("/api/v1/platform/billing/payments");
}

export function nestListBillingAudit(): Promise<NestBillingAudit[]> {
  return nestFetch("/api/v1/platform/billing/audit");
}

export type NestPlatformPayment = {
  id: string;
  companyId: string;
  companyName: string;
  invoiceId: string;
  invoiceReference: string;
  amount: string;
  currency: string;
  channel: string;
  status: string;
  txRef: string | null;
  bankReference: string | null;
  evidenceStorageKey: string | null;
  failureReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
};

export type NestBillingAudit = {
  id: string;
  companyId: string;
  companyName: string;
  action: string;
  actorEmail: string;
  details: unknown;
  createdAt: string;
};

export type NestBillingOverview = {
  counts: {
    companies: number;
    trialing: number;
    active: number;
    expired: number;
    suspended: number;
    paymentPending: number;
    pastDue: number;
    canceled: number;
    expiringSoon?: number;
  };
  revenue: {
    paidInvoiceTotal: string;
    outstandingOpen: string;
    failedPayments: number;
    mrr: number;
    arr: number;
  };
};

export function nestBillingOverview(): Promise<NestBillingOverview> {
  return nestFetch("/api/v1/platform/billing/overview");
}

export function nestInvoicePdf(invoiceId: string, scope: "company" | "platform"): Promise<Blob> {
  const path =
    scope === "company"
      ? `${COMPANY_BILLING}/invoices/${invoiceId}/pdf`
      : `/api/v1/platform/billing/invoices/${invoiceId}/pdf`;
  return nestFetchBlob(path);
}

export function nestSuspendSubscription(
  companyId: string,
  reason?: string
): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/suspend`, {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

export function nestReactivateSubscription(companyId: string): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/reactivate`, {
    method: "POST",
  });
}

export function nestExtendTrial(companyId: string, days: number): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/extend-trial`, {
    method: "POST",
    body: JSON.stringify({ days }),
  });
}

export function nestApplyGrace(companyId: string, days: number): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/grace`, {
    method: "POST",
    body: JSON.stringify({ days }),
  });
}

export function nestApplyPlanChange(companyId: string): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/apply-plan-change`, {
    method: "POST",
  });
}

export function nestConfirmCancel(companyId: string): Promise<NestSubscription> {
  return nestFetch<NestSubscription>(`${SUBSCRIPTIONS}/${companyId}/confirm-cancel`, {
    method: "POST",
  });
}

export function nestSetTaxConfig(
  taxRateBps: number | null
): Promise<{ taxRateBps: number | null }> {
  return nestFetch(PLATFORM_TAX, {
    method: "POST",
    body: JSON.stringify({ taxRateBps }),
  });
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
  PAYMENT_PENDING: "Payment pending",
  SUSPENDED: "Suspended",
  EXPIRED: "Expired",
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

const PLAN_LABEL: Record<string, string> = {
  starter: "Starter",
  essential: "Starter",
  business: "Professional",
  professional: "Professional",
  enterprise: "Enterprise",
  custom: "Custom",
};

export function planDisplayName(code: string): string {
  return PLAN_LABEL[code.trim().toLowerCase()] ?? code;
}
