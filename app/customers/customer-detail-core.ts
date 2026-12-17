import { isPolicyEffective } from "@/app/lib/insurance-ops-core";
import type {
  ActivityEvent,
  Customer,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";

export interface CustomerDetailCounts {
  vehicles: number;
  policies: number;
  accidents: number;
  claims: number;
  documents: number;
}

export interface CustomerDetail {
  customer: Customer;
  counts: CustomerDetailCounts;
  isInsured: boolean;
}

export interface CustomerTabItem {
  label: string;
  href: string;
}

export function buildCustomerDetail(
  state: InsuranceOpsState,
  customerId: string,
  today: string
): CustomerDetail | undefined {
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return undefined;

  const policies = state.policies.filter(
    (policy) => policy.customerId === customerId
  );

  return {
    customer,
    counts: {
      vehicles: state.vehicles.filter(
        (vehicle) => vehicle.customerId === customerId
      ).length,
      policies: policies.length,
      accidents: state.accidents.filter(
        (accident) => accident.reportingCustomerId === customerId
      ).length,
      claims: state.claims.filter(
        (claim) => claim.customerId === customerId
      ).length,
      documents: state.documents.filter(
        (document) => document.customerId === customerId
      ).length,
    },
    isInsured: policies.some((policy) => isPolicyEffective(policy, today)),
  };
}

export function listCustomerActivity(
  activityEvents: ActivityEvent[],
  customerId: string
): ActivityEvent[] {
  return activityEvents
    .filter((event) => event.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildCustomerTabItems(customerId: string): CustomerTabItem[] {
  const base = `/customers/${customerId}`;
  return [
    { label: "Overview", href: base },
    { label: "Verification", href: `${base}/verification` },
    { label: "Vehicles", href: `${base}/vehicles` },
    { label: "Policies", href: `${base}/policies` },
    { label: "Accidents", href: `${base}/accidents` },
    { label: "Claims", href: `${base}/claims` },
    { label: "Documents", href: `${base}/documents` },
    { label: "Activity", href: `${base}/activity` },
  ];
}

export function isCustomerTabActive(
  pathname: string,
  href: string,
  overviewHref: string
): boolean {
  return href === overviewHref
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}
