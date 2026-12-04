import { samePhysicalIdentity } from "@/app/lib/insurance-ops-core";
import type {
  Customer,
  InsuranceOpsState,
  Vehicle,
  VehicleStatus,
  VehicleVerificationStatus,
} from "@/app/lib/insurance-ops-types";

export interface VehicleListRow {
  vehicle: Vehicle;
  ownerName: string;
  owner: Customer | undefined;
  policyCount: number;
}

export interface VehicleListFilters {
  query: string;
  verificationStatus: string;
  vehicleStatus: string;
}

export type VehicleListSortDirection = "asc" | "desc";

export function customerDisplayName(customer: Customer | undefined): string {
  if (!customer) return "Unknown owner";
  return [customer.firstName, customer.middleName, customer.lastName]
    .filter(Boolean)
    .join(" ");
}

export function vehicleMakeModel(vehicle: Vehicle): string {
  return `${vehicle.make} ${vehicle.model}`;
}

export function countPoliciesForVehicle(
  state: InsuranceOpsState,
  vehicleId: string
): number {
  return state.policies.filter((policy) => policy.vehicleId === vehicleId)
    .length;
}

export function buildVehicleListRows(
  state: InsuranceOpsState
): VehicleListRow[] {
  return state.vehicles.map((vehicle) => {
    const owner = state.customers.find(
      (customer) => customer.id === vehicle.customerId
    );
    return {
      vehicle,
      owner,
      ownerName: customerDisplayName(owner),
      policyCount: countPoliciesForVehicle(state, vehicle.id),
    };
  });
}

export function listCustomerVehicles(
  state: InsuranceOpsState,
  customerId: string
): VehicleListRow[] {
  return buildVehicleListRows(state).filter(
    (row) => row.vehicle.customerId === customerId
  );
}

export function filterVehicleListRows(
  rows: VehicleListRow[],
  filters: VehicleListFilters
): VehicleListRow[] {
  const query = filters.query.trim().toLowerCase();

  return rows.filter(({ vehicle, ownerName, owner }) => {
    const searchable = [
      vehicle.id,
      vehicle.registrationNumber,
      vehicle.make,
      vehicle.model,
      vehicle.vin,
      vehicle.customerId,
      ownerName,
      owner?.email,
      owner?.phone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return (
      (!query || searchable.includes(query)) &&
      (filters.verificationStatus === "All" ||
        vehicle.verificationStatus ===
          (filters.verificationStatus as VehicleVerificationStatus)) &&
      (filters.vehicleStatus === "All" ||
        vehicle.status === (filters.vehicleStatus as VehicleStatus))
    );
  });
}

export function sortVehicleListRows(
  rows: VehicleListRow[],
  sortValue?: (row: VehicleListRow) => string | number,
  direction: VehicleListSortDirection = "asc"
): VehicleListRow[] {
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

export function customerVehicleEditHref(
  customerId: string,
  vehicleId: string
): string {
  return `/customers/${customerId}/vehicles/${vehicleId}/edit`;
}

export function customerVehicleTransferHref(
  customerId: string,
  vehicleId: string
): string {
  return `/customers/${customerId}/vehicles/${vehicleId}/transfer`;
}

export function vehicleDetailHref(vehicleId: string): string {
  return `/vehicles/${vehicleId}`;
}

/** Other ownership records for the same physical vehicle (plate/VIN), newest first. */
export function listRelatedOwnershipRecords(
  state: InsuranceOpsState,
  vehicle: Vehicle
): Vehicle[] {
  return state.vehicles
    .filter(
      (entry) =>
        entry.id !== vehicle.id && samePhysicalIdentity(entry, vehicle)
    )
    .sort((a, b) =>
      b.ownershipStartDate.localeCompare(a.ownershipStartDate, undefined, {
        numeric: true,
      })
    );
}

export const ACTIVE_POLICY_TRANSFER_ERROR =
  "Active policies must be resolved before transfer";

export function isActivePolicyTransferError(message: string | undefined): boolean {
  return message === ACTIVE_POLICY_TRANSFER_ERROR;
}
