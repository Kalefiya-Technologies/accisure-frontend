import { customerVerificationHref } from "@/app/customers/customer-list-core";
import {
  derivePremiumStatus,
  isActiveOwnership,
  isPolicyEffective,
} from "@/app/lib/insurance-ops-core";
import type {
  ActivityEvent,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";

export type StaffDashboardKpiId =
  | "customers"
  | "pending-verification"
  | "more-info-requested"
  | "active-ownerships"
  | "effective-policies"
  | "premiums-due"
  | "premiums-overdue"
  | "open-claim-refs"
  | "claims-pending"
  | "claims-approved"
  | "claims-rejected"
  | "open-accidents";

export interface StaffDashboardKpis {
  customers: number;
  pendingVerification: number;
  moreInfoRequested: number;
  activeOwnerships: number;
  effectivePolicies: number;
  premiumsDue: number;
  premiumsOverdue: number;
  openClaimRefs: number;
  claimsPending: number;
  claimsApproved: number;
  claimsRejected: number;
  openAccidents: number;
}

export interface StaffDashboardKpiCard {
  id: StaffDashboardKpiId;
  label: string;
  value: number;
  tone: "neutral" | "info" | "warning" | "success" | "error";
}

export type StaffDashboardQueueKind =
  | "customer-verification"
  | "premium-collection"
  | "assigned-claim";

export interface StaffDashboardWorkQueueItem {
  id: string;
  kind: StaffDashboardQueueKind;
  label: string;
  href: string;
  status?: string;
  detail?: string;
}

export interface StaffDashboardClaimReferenceItem {
  id: string;
  summary: string;
  date: string;
  status: string;
  customerId: string;
}

export interface StaffDashboardAccidentItem {
  id: string;
  referenceNumber: string;
  location: string;
  date: string;
  status: string;
}

export interface DeriveStaffDashboardOptions {
  today: string;
  activityFrom?: string;
  activityTo?: string;
  assignedOfficerAccountId?: string;
}

export interface StaffDashboardModel {
  kpis: StaffDashboardKpis;
  kpiCards: StaffDashboardKpiCard[];
  workQueues: StaffDashboardWorkQueueItem[];
  claimReferenceItems: StaffDashboardClaimReferenceItem[];
  recentAccidents: StaffDashboardAccidentItem[];
  activity: ActivityEvent[];
}

function activityDateOnly(createdAt: string): string {
  return createdAt.slice(0, 10);
}

function customerDisplayName(
  customer: InsuranceOpsState["customers"][number]
): string {
  return `${customer.firstName} ${customer.lastName}`.trim();
}

function buildKpiCards(kpis: StaffDashboardKpis): StaffDashboardKpiCard[] {
  const cards: StaffDashboardKpiCard[] = [
    {
      id: "customers",
      label: "Customers",
      value: kpis.customers,
      tone: "neutral",
    },
    {
      id: "pending-verification",
      label: "Pending verification",
      value: kpis.pendingVerification,
      tone: "warning",
    },
  ];

  if (kpis.moreInfoRequested > 0) {
    cards.push({
      id: "more-info-requested",
      label: "More info requested",
      value: kpis.moreInfoRequested,
      tone: "warning",
    });
  }

  cards.push(
    {
      id: "active-ownerships",
      label: "Active ownerships",
      value: kpis.activeOwnerships,
      tone: "info",
    },
    {
      id: "effective-policies",
      label: "Effective policies",
      value: kpis.effectivePolicies,
      tone: "success",
    },
    {
      id: "premiums-due",
      label: "Premiums due",
      value: kpis.premiumsDue,
      tone: "warning",
    },
    {
      id: "premiums-overdue",
      label: "Premiums overdue",
      value: kpis.premiumsOverdue,
      tone: "error",
    },
    {
      id: "claims-pending",
      label: "Pending claims",
      value: kpis.claimsPending,
      tone: "warning",
    },
    {
      id: "claims-approved",
      label: "Approved claims",
      value: kpis.claimsApproved,
      tone: "success",
    },
    {
      id: "claims-rejected",
      label: "Rejected claims",
      value: kpis.claimsRejected,
      tone: "error",
    },
    {
      id: "open-accidents",
      label: "Open accidents",
      value: kpis.openAccidents,
      tone: "info",
    }
  );

  if (kpis.openClaimRefs > 0) {
    cards.push({
      id: "open-claim-refs",
      label: "Open claim references",
      value: kpis.openClaimRefs,
      tone: "info",
    });
  }

  return cards;
}

/** Pure InsuranceOps-derived staff dashboard model. Snapshot KPIs ignore activity range. */
const PENDING_CLAIM_STATUSES = new Set([
  "Draft",
  "Submitted",
  "Under Review",
  "Assigned",
  "Assessment Pending",
  "Investigation Pending",
  "Additional Information Required",
  "Settlement Pending",
]);

const APPROVED_CLAIM_STATUSES = new Set(["Approved", "Partially Approved"]);

export function deriveStaffDashboard(
  state: InsuranceOpsState,
  options: DeriveStaffDashboardOptions
): StaffDashboardModel {
  const { today, activityFrom, activityTo, assignedOfficerAccountId } = options;

  const pendingCustomers = state.customers.filter(
    (customer) => customer.verificationStatus === "Pending review"
  );
  const moreInfoCustomers = state.customers.filter(
    (customer) => customer.verificationStatus === "More info requested"
  );

  let premiumsDue = 0;
  let premiumsOverdue = 0;
  const collectionQueue: StaffDashboardWorkQueueItem[] = [];

  for (const premium of state.premiums) {
    const status = derivePremiumStatus(
      premium,
      state.paymentTransactions,
      today
    );
    if (status === "Due") premiumsDue += 1;
    if (status === "Overdue") premiumsOverdue += 1;
    if (status === "Due" || status === "Overdue") {
      collectionQueue.push({
        id: `collect-${premium.id}`,
        kind: "premium-collection",
        label: premium.invoiceNumber,
        href: `/premiums/${premium.id}`,
        status,
        detail: `Due ${premium.dueDate}`,
      });
    }
  }

  const kpis: StaffDashboardKpis = {
    customers: state.customers.length,
    pendingVerification: pendingCustomers.length,
    moreInfoRequested: moreInfoCustomers.length,
    activeOwnerships: state.vehicles.filter((vehicle) =>
      isActiveOwnership(vehicle, today)
    ).length,
    effectivePolicies: state.policies.filter((policy) =>
      isPolicyEffective(policy, today)
    ).length,
    premiumsDue,
    premiumsOverdue,
    openClaimRefs: state.claims.filter(
      (claim) =>
        claim.status !== "Rejected" &&
        claim.status !== "Settled" &&
        claim.status !== "Closed"
    ).length,
    claimsPending: state.claims.filter((claim) =>
      PENDING_CLAIM_STATUSES.has(claim.status)
    ).length,
    claimsApproved: state.claims.filter((claim) =>
      APPROVED_CLAIM_STATUSES.has(claim.status)
    ).length,
    claimsRejected: state.claims.filter((claim) => claim.status === "Rejected")
      .length,
    openAccidents: state.accidents.filter(
      (accident) => accident.status !== "Closed"
    ).length,
  };

  const assignedClaims: StaffDashboardWorkQueueItem[] = assignedOfficerAccountId
    ? state.claims
        .filter(
          (claim) =>
            claim.assignedOfficerAccountId === assignedOfficerAccountId &&
            claim.status !== "Rejected" &&
            claim.status !== "Settled" &&
            claim.status !== "Closed"
        )
        .map((claim) => ({
          id: `assigned-${claim.id}`,
          kind: "assigned-claim" as const,
          label: claim.referenceNumber,
          href: `/claims/${claim.id}`,
          status: claim.status,
          detail: claim.description,
        }))
    : [];

  const workQueues: StaffDashboardWorkQueueItem[] = [
    ...pendingCustomers.map((customer) => ({
      id: `verify-${customer.id}`,
      kind: "customer-verification" as const,
      label: customerDisplayName(customer),
      href: customerVerificationHref(customer.id),
      status: customer.verificationStatus,
      detail: customer.id,
    })),
    ...collectionQueue,
    ...assignedClaims,
  ];

  const claimReferenceItems: StaffDashboardClaimReferenceItem[] =
    state.claims.map((claim) => ({
      id: claim.id,
      summary: claim.description,
      date: claim.submittedAt,
      status: claim.status,
      customerId: claim.customerId,
    }));

  const activity = [...state.activityEvents]
    .filter((event) => {
      const day = activityDateOnly(event.createdAt);
      if (activityFrom && day < activityFrom) return false;
      if (activityTo && day > activityTo) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const recentAccidents: StaffDashboardAccidentItem[] = [...state.accidents]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)
    .map((accident) => ({
      id: accident.id,
      referenceNumber: accident.referenceNumber,
      location: accident.location || accident.city,
      date: accident.accidentDate,
      status: accident.status,
    }));

  return {
    kpis,
    kpiCards: buildKpiCards(kpis),
    workQueues,
    claimReferenceItems,
    recentAccidents,
    activity,
  };
}
