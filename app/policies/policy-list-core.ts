import {
  createId,
  derivePolicyStatus,
  isActiveOwnership,
  isPolicyEffective,
  todayDateOnly,
} from "@/app/lib/insurance-ops-core";
import type {
  Customer,
  InsuranceOpsState,
  Policy,
  PolicyStatus,
  ProductType,
  Vehicle,
} from "@/app/lib/insurance-ops-types";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

export interface PolicyListRow {
  policy: Policy;
  displayStatus: PolicyStatus;
  isEffective: boolean;
  customer: Customer | undefined;
  customerName: string;
  vehicle: Vehicle | undefined;
  registrationNumber: string;
}

export interface PolicyListFilters {
  query: string;
  status: string;
  productType: string;
}

export type PolicyListSortDirection = "asc" | "desc";

export function formatMoney(amount: number, currency = "USD"): string {
  return `${currency} ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function nextPolicyNumber(): string {
  return createId("POL").toUpperCase();
}

export function buildPolicyListRows(
  state: InsuranceOpsState,
  today: string = todayDateOnly()
): PolicyListRow[] {
  return state.policies.map((policy) => {
    const customer = state.customers.find(
      (entry) => entry.id === policy.customerId
    );
    const vehicle = state.vehicles.find(
      (entry) => entry.id === policy.vehicleId
    );
    return {
      policy,
      displayStatus: derivePolicyStatus(policy, today),
      isEffective: isPolicyEffective(policy, today),
      customer,
      customerName: customerDisplayName(customer),
      vehicle,
      registrationNumber: vehicle?.registrationNumber ?? "Unknown plate",
    };
  });
}

export function listCustomerPolicies(
  state: InsuranceOpsState,
  customerId: string,
  today: string = todayDateOnly()
): PolicyListRow[] {
  return buildPolicyListRows(state, today).filter(
    (row) => row.policy.customerId === customerId
  );
}

export function listActiveOwnershipVehiclesForCustomer(
  state: InsuranceOpsState,
  customerId: string,
  asOfDate: string = todayDateOnly()
): Vehicle[] {
  return state.vehicles.filter(
    (vehicle) =>
      vehicle.customerId === customerId && isActiveOwnership(vehicle, asOfDate)
  );
}

export function filterPolicyListRows(
  rows: PolicyListRow[],
  filters: PolicyListFilters
): PolicyListRow[] {
  const query = filters.query.trim().toLowerCase();

  return rows.filter(
    ({
      policy,
      customerName,
      customer,
      registrationNumber,
      displayStatus,
    }) => {
      const searchable = [
        policy.id,
        policy.policyNumber,
        policy.customerId,
        policy.vehicleId,
        policy.productType,
        customerName,
        customer?.email,
        customer?.phone,
        registrationNumber,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (filters.status === "All" || displayStatus === filters.status) &&
        (filters.productType === "All" ||
          policy.productType === (filters.productType as ProductType))
      );
    }
  );
}

export function sortPolicyListRows(
  rows: PolicyListRow[],
  sortValue?: (row: PolicyListRow) => string | number,
  direction: PolicyListSortDirection = "asc"
): PolicyListRow[] {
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

export function policyDetailHref(policyId: string): string {
  return `/policies/${policyId}`;
}

export function policyEditHref(policyId: string): string {
  return `/policies/${policyId}/edit`;
}

export function customerPolicyEditHref(
  customerId: string,
  policyId: string
): string {
  return `/customers/${customerId}/policies/${policyId}/edit`;
}

export function customerPoliciesHref(customerId: string): string {
  return `/customers/${customerId}/policies`;
}

export function customerNewPolicyHref(customerId: string): string {
  return `/customers/${customerId}/policies/new`;
}

export function canEditPolicyStatus(status: PolicyStatus): boolean {
  return status === "Draft" || status === "Pending";
}

export function canCancelPolicyStatus(status: PolicyStatus): boolean {
  return status === "Draft" || status === "Pending" || status === "Active";
}

export function canActivatePolicyStatus(status: PolicyStatus): boolean {
  return status === "Draft" || status === "Pending";
}

export function canRenewPolicyStatus(status: PolicyStatus): boolean {
  return status === "Active" || status === "Expired";
}

export function coverageBadgeLabel(isEffective: boolean): string {
  return isEffective ? "Effective coverage" : "Not effective";
}
