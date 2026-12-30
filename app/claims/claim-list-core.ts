import { isOpenClaimStatus } from "@/app/lib/insurance-ops-core";
import type {
  Claim,
  ClaimStatus,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

export type ClaimListSortDirection = "asc" | "desc";

export interface ClaimListRow {
  claim: Claim;
  customerName: string;
  customerMissing: boolean;
  plate: string;
  vehicleExists: boolean;
  policyNumber: string;
  policyExists: boolean;
  accidentReference: string;
  accidentExists: boolean;
}

export function claimDetailHref(claimId: string): string {
  return `/claims/${claimId}`;
}

export function claimListHref(): string {
  return "/claims/list";
}

export function claimRegisterHref(accidentId?: string): string {
  return accidentId
    ? `/claims/new?accidentId=${encodeURIComponent(accidentId)}`
    : "/claims/new";
}

export const CLAIM_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "All", label: "All statuses" },
  { value: "Draft", label: "Draft" },
  { value: "Submitted", label: "Submitted" },
  { value: "Under Review", label: "Under Review" },
  { value: "Assigned", label: "Assigned" },
  { value: "Assessment Pending", label: "Assessment Pending" },
  { value: "Investigation Pending", label: "Investigation Pending" },
  {
    value: "Additional Information Required",
    label: "Additional Information Required",
  },
  { value: "Approved", label: "Approved" },
  { value: "Partially Approved", label: "Partially Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "Settlement Pending", label: "Settlement Pending" },
  { value: "Settled", label: "Settled" },
  { value: "Closed", label: "Closed" },
];

export function buildClaimListRows(state: InsuranceOpsState): ClaimListRow[] {
  return state.claims.map((claim) => {
    const customer = state.customers.find(
      (entry) => entry.id === claim.customerId
    );
    const vehicle = state.vehicles.find((entry) => entry.id === claim.vehicleId);
    const policy = state.policies.find((entry) => entry.id === claim.policyId);
    const accident = state.accidents.find(
      (entry) => entry.id === claim.accidentId
    );
    const accidentPlate =
      accident?.involvedVehicles.find(
        (entry) => entry.vehicleId === claim.vehicleId
      )?.registrationNumber ??
      accident?.involvedVehicles[0]?.registrationNumber;

    return {
      claim,
      customerName: customer
        ? customerDisplayName(customer)
        : claim.customerId,
      customerMissing: !customer,
      plate: vehicle?.registrationNumber ?? accidentPlate ?? "Not provided",
      vehicleExists: Boolean(vehicle),
      policyNumber:
        policy?.policyNumber ??
        claim.coverageSnapshot?.policyNumber ??
        claim.policyId,
      policyExists: Boolean(policy),
      accidentReference: accident?.referenceNumber ?? claim.accidentId,
      accidentExists: Boolean(accident),
    };
  });
}

export function filterClaimListRows(
  rows: ClaimListRow[],
  filters: { query: string; status: string }
): ClaimListRow[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.status !== "All" && row.claim.status !== filters.status) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      row.claim.referenceNumber,
      row.customerName,
      row.claim.customerId,
      row.plate,
      row.policyNumber,
      row.accidentReference,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function sortClaimListRows(
  rows: ClaimListRow[],
  sortKey: string | null,
  direction: ClaimListSortDirection
): ClaimListRow[] {
  const key = sortKey ?? "submittedAt";
  const sorted = [...rows].sort((a, b) => {
    const compare =
      key === "customer"
        ? a.customerName.localeCompare(b.customerName) ||
          a.claim.referenceNumber.localeCompare(b.claim.referenceNumber)
        : key === "status"
          ? a.claim.status.localeCompare(b.claim.status) ||
            a.claim.referenceNumber.localeCompare(b.claim.referenceNumber)
          : key === "accidentDate"
            ? a.claim.accidentDate.localeCompare(b.claim.accidentDate) ||
              a.claim.referenceNumber.localeCompare(b.claim.referenceNumber)
            : key === "updatedAt"
              ? a.claim.updatedAt.localeCompare(b.claim.updatedAt) ||
                a.claim.referenceNumber.localeCompare(b.claim.referenceNumber)
              : key === "referenceNumber"
                ? a.claim.referenceNumber.localeCompare(b.claim.referenceNumber)
                : a.claim.submittedAt.localeCompare(b.claim.submittedAt) ||
                  a.claim.referenceNumber.localeCompare(b.claim.referenceNumber);
    return compare;
  });
  return direction === "desc" ? sorted.reverse() : sorted;
}

export function clampClaimListPage(
  page: number,
  totalItems: number,
  pageSize: number
): number {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return Math.min(Math.max(1, page), totalPages);
}

export function isClaimOpen(status: ClaimStatus): boolean {
  return isOpenClaimStatus(status);
}
