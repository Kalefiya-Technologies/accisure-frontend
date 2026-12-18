import type {
  Accident,
  AccidentStatus,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";
import {
  accidentVisibleToInsurer,
  presentAccident,
  type PresentedAccident,
} from "@/app/lib/insurer-scope";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

export type AccidentListSortDirection = "asc" | "desc";

export interface AccidentListRow {
  accident: PresentedAccident;
  customerName: string;
  primaryPlate: string;
  vehicleCount: number;
}

export function accidentDetailHref(accidentId: string): string {
  return `/accidents/${accidentId}`;
}

export function accidentEditHref(accidentId: string): string {
  return `/accidents/${accidentId}/edit`;
}

export function accidentReviewHref(accidentId: string): string {
  return `/accidents/${accidentId}/review`;
}

export function buildAccidentListRows(
  state: InsuranceOpsState,
  insurerId?: string
): AccidentListRow[] {
  return state.accidents.flatMap((accident) => {
    if (!accidentVisibleToInsurer(state, accident, insurerId)) return [];
    const view = presentAccident(state, accident, insurerId);
    const customer = view.reportingCustomerVisible
      ? state.customers.find((entry) => entry.id === accident.reportingCustomerId)
      : undefined;
    return [{
      accident: view,
      customerName: customer
        ? customerDisplayName(customer)
        : isLinkedAccident(accident)
          ? "Reported by another insurer"
          : view.reportingCustomerVisible
            ? accident.reportingCustomerId
            : "Insured elsewhere",
      primaryPlate:
        view.involvedVehicles[0]?.registrationNumber ?? "—",
      vehicleCount: view.involvedVehicles.length,
    }];
  });
}

export function filterAccidentListRows(
  rows: AccidentListRow[],
  filters: { query: string; status: string }
): AccidentListRow[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.status !== "All" && row.accident.status !== filters.status) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      row.accident.referenceNumber,
      row.accident.description,
      row.accident.location,
      row.accident.city,
      row.customerName,
      row.primaryPlate,
      row.accident.accidentType,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function sortAccidentListRows(
  rows: AccidentListRow[],
  sortKey: string | null,
  direction: AccidentListSortDirection
): AccidentListRow[] {
  if (!sortKey) return rows;
  const sorted = [...rows].sort((a, b) => {
    const left =
      sortKey === "referenceNumber"
        ? a.accident.referenceNumber
        : sortKey === "customer"
          ? a.customerName
          : sortKey === "date"
            ? a.accident.accidentDate
            : sortKey === "status"
              ? a.accident.status
              : a.accident.referenceNumber;
    const right =
      sortKey === "referenceNumber"
        ? b.accident.referenceNumber
        : sortKey === "customer"
          ? b.customerName
          : sortKey === "date"
            ? b.accident.accidentDate
            : sortKey === "status"
              ? b.accident.status
              : b.accident.referenceNumber;
    return left.localeCompare(right);
  });
  return direction === "desc" ? sorted.reverse() : sorted;
}

export function canEditAccidentStatus(status: AccidentStatus): boolean {
  return status !== "Closed";
}

export function isAccidentEligibleForClaim(status: AccidentStatus): boolean {
  return status === "Reviewed";
}

export function isLinkedAccident(accident: Pick<Accident, "access">): boolean {
  return accident.access === "Involved";
}

export function accidentStatusNeedsNote(
  from: AccidentStatus,
  to: AccidentStatus
): boolean {
  return (
    to === "Additional Information Required" ||
    to === "Closed" ||
    (from === "Reviewed" && to === "Under Review")
  );
}

/** Mirrors the server: reviewed and closed reports are locked so claims never see their facts change. */
export function canEditAccidentFacts(status: AccidentStatus): boolean {
  return (
    status === "Submitted" ||
    status === "Under Review" ||
    status === "Additional Information Required"
  );
}

export function clampAccidentListPage(
  page: number,
  totalItems: number,
  pageSize: number
): number {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return Math.min(Math.max(1, page), totalPages);
}

export function accidentRegisterHref(): string {
  return "/accidents/new";
}

export const ACCIDENT_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "All", label: "All statuses" },
  { value: "Submitted", label: "Submitted" },
  { value: "Under Review", label: "Under Review" },
  {
    value: "Additional Information Required",
    label: "Additional Information Required",
  },
  { value: "Reviewed", label: "Reviewed" },
  { value: "Closed", label: "Closed" },
];

export const ACCIDENT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "Rear-End Collision", label: "Rear-End Collision" },
  { value: "Side-Impact Collision", label: "Side-Impact Collision" },
  { value: "Head-On Collision", label: "Head-On Collision" },
  { value: "Single Vehicle", label: "Single Vehicle" },
  { value: "Parking / Stationary Impact", label: "Parking / Stationary Impact" },
  { value: "Weather / Hail Damage", label: "Weather / Hail Damage" },
  { value: "Other", label: "Other" },
];
