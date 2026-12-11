import {
  derivePremiumStatus,
  getPremiumAmountPaid,
  getPremiumBalanceRemaining,
  todayDateOnly,
} from "@/app/lib/insurance-ops-core";
import type {
  Customer,
  InsuranceOpsState,
  PaymentTransaction,
  Policy,
  Premium,
  PremiumStatus,
} from "@/app/lib/insurance-ops-types";
import { formatMoney } from "@/app/policies/policy-list-core";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

export { formatMoney };

export interface PremiumListRow {
  premium: Premium;
  displayStatus: PremiumStatus;
  amountPaid: number;
  balanceRemaining: number;
  customer: Customer | undefined;
  customerName: string;
  policy: Policy | undefined;
  policyNumber: string;
  transactions: PaymentTransaction[];
}

export interface PremiumListFilters {
  query: string;
  status: string;
}

export type PremiumListSortDirection = "asc" | "desc";

export function buildPremiumListRows(
  state: InsuranceOpsState,
  today: string = todayDateOnly()
): PremiumListRow[] {
  return state.premiums.map((premium) => {
    const customer = state.customers.find(
      (entry) => entry.id === premium.customerId
    );
    const policy = state.policies.find(
      (entry) => entry.id === premium.policyId
    );
    const transactions = state.paymentTransactions.filter(
      (transaction) => transaction.premiumId === premium.id
    );
    return {
      premium,
      displayStatus: derivePremiumStatus(
        premium,
        state.paymentTransactions,
        today
      ),
      amountPaid: getPremiumAmountPaid(premium.id, state.paymentTransactions),
      balanceRemaining: getPremiumBalanceRemaining(
        premium,
        state.paymentTransactions
      ),
      customer,
      customerName: customerDisplayName(customer),
      policy,
      policyNumber: policy?.policyNumber ?? premium.policyId,
      transactions,
    };
  });
}

export function listPolicyPremiums(
  state: InsuranceOpsState,
  policyId: string,
  today: string = todayDateOnly()
): PremiumListRow[] {
  return buildPremiumListRows(state, today).filter(
    (row) => row.premium.policyId === policyId
  );
}

export function filterPremiumListRows(
  rows: PremiumListRow[],
  filters: PremiumListFilters
): PremiumListRow[] {
  const query = filters.query.trim().toLowerCase();

  return rows.filter(
    ({
      premium,
      customerName,
      customer,
      policyNumber,
      displayStatus,
    }) => {
      const searchable = [
        premium.id,
        premium.invoiceNumber,
        premium.policyId,
        premium.customerId,
        premium.periodLabel,
        policyNumber,
        customerName,
        customer?.email,
        customer?.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (filters.status === "All" || displayStatus === filters.status)
      );
    }
  );
}

export function sortPremiumListRows(
  rows: PremiumListRow[],
  sortValue?: (row: PremiumListRow) => string | number,
  direction: PremiumListSortDirection = "asc"
): PremiumListRow[] {
  if (!sortValue) return rows;
  const sorted = [...rows].sort((a, b) => {
    const left = sortValue(a);
    const right = sortValue(b);
    if (typeof left === "number" && typeof right === "number") {
      return left - right;
    }
    return String(left).localeCompare(String(right), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
  return direction === "desc" ? sorted.reverse() : sorted;
}

export function premiumDetailHref(premiumId: string): string {
  return `/premiums/${premiumId}`;
}

export function premiumPaymentsHref(premiumId: string): string {
  return `/premiums/${premiumId}#payment-transactions`;
}

export function policyPremiumsHref(policyId: string): string {
  return `/policies/${policyId}`;
}

export interface PremiumListSummary {
  totalInvoices: number;
  totalCollected: number;
  outstandingBalance: number;
  overdueInvoices: number;
  currency: string;
}

export function summarizePremiumListRows(
  rows: PremiumListRow[]
): PremiumListSummary {
  const currency =
    rows.find((row) => row.premium.currency)?.premium.currency ?? "ETB";
  return rows.reduce<PremiumListSummary>(
    (summary, row) => ({
      totalInvoices: summary.totalInvoices + 1,
      totalCollected: summary.totalCollected + row.amountPaid,
      outstandingBalance: summary.outstandingBalance + row.balanceRemaining,
      overdueInvoices:
        summary.overdueInvoices + (row.displayStatus === "Overdue" ? 1 : 0),
      currency: summary.currency || row.premium.currency || "ETB",
    }),
    {
      totalInvoices: 0,
      totalCollected: 0,
      outstandingBalance: 0,
      overdueInvoices: 0,
      currency,
    }
  );
}

export function canRecordPaymentAgainstStatus(
  status: PremiumStatus
): boolean {
  return status === "Due" || status === "Overdue";
}

export function canCloseOpenPremium(
  status: PremiumStatus,
  amountPaid: number,
  amount: number
): boolean {
  if (status === "Paid" || status === "Waived" || status === "Cancelled") {
    return false;
  }
  return Math.round(amountPaid * 100) < Math.round(amount * 100);
}
