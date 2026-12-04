import type {
  Customer,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";

export interface CustomerListRow {
  customer: Customer;
  counts: {
    vehicles: number;
    policies: number;
    claims: number;
  };
}

export interface CustomerListFilters {
  query: string;
  verificationStatus: string;
  accountStatus: string;
  region: string;
  city: string;
}

export function buildCustomerListRows(
  state: InsuranceOpsState
): CustomerListRow[] {
  return state.customers.map((customer) => ({
    customer,
    counts: {
      vehicles: state.vehicles.filter(
        (vehicle) => vehicle.customerId === customer.id
      ).length,
      policies: state.policies.filter(
        (policy) => policy.customerId === customer.id
      ).length,
      claims: state.claimRefs.filter(
        (claim) => claim.customerId === customer.id
      ).length,
    },
  }));
}

export function filterCustomerListRows(
  rows: CustomerListRow[],
  filters: CustomerListFilters
): CustomerListRow[] {
  const query = filters.query.trim().toLowerCase();

  return rows.filter(({ customer }) => {
    const searchable = [
      customer.id,
      customer.firstName,
      customer.middleName,
      customer.lastName,
      customer.phone,
      customer.email,
      customer.identificationNumber,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return (
      (!query || searchable.includes(query)) &&
      (filters.verificationStatus === "All" ||
        customer.verificationStatus === filters.verificationStatus) &&
      (filters.accountStatus === "All" ||
        customer.accountStatus === filters.accountStatus) &&
      (filters.region === "All" || customer.region === filters.region) &&
      (filters.city === "All" || customer.city === filters.city)
    );
  });
}
