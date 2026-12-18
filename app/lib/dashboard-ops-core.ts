import { customerVerificationHref } from "@/app/customers/customer-list-core";
import {
  derivePremiumStatus,
  isActiveOwnership,
  isPolicyEffective,
} from "@/app/lib/insurance-ops-core";
import type {
  DashboardActivityItem,
  DashboardSummaryCard,
} from "@/app/lib/dashboard-types";
import type {
  ActivityEvent,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";
import type { StaffWorkflowState } from "@/app/lib/staff-workflow-core";
import { EMPTY_WORKFLOW } from "@/app/lib/staff-workflow-core";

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
  | "open-accidents"
  | "flagged-claims"
  | "pending-assessments"
  | "active-repairs";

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
  flaggedClaims: number;
  pendingAssessments: number;
  activeRepairs: number;
}

export interface StaffDashboardKpiCard {
  id: string;
  label: string;
  value: number;
  tone: "neutral" | "info" | "warning" | "success" | "error";
}

export type StaffDashboardQueueKind =
  | "customer-verification"
  | "premium-collection"
  | "assigned-claim"
  | "flagged-claim"
  | "pending-assessment"
  | "active-repair"
  | "settlement-approval"
  | "recovery-open";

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
  workflow?: StaffWorkflowState;
  permissions?: readonly string[];
  roles?: readonly string[];
}

export interface StaffDashboardModel {
  kpis: StaffDashboardKpis;
  kpiCards: StaffDashboardKpiCard[];
  workQueues: StaffDashboardWorkQueueItem[];
  claimReferenceItems: StaffDashboardClaimReferenceItem[];
  recentAccidents: StaffDashboardAccidentItem[];
  activity: ActivityEvent[];
}

const KPI_PERMISSION: Record<StaffDashboardKpiId, string> = {
  customers: "customer:view",
  "pending-verification": "customer:view",
  "more-info-requested": "customer:view",
  "active-ownerships": "vehicle:view",
  "effective-policies": "policy:view",
  "premiums-due": "premium:view",
  "premiums-overdue": "premium:view",
  "open-claim-refs": "claim:view",
  "claims-pending": "claim:view",
  "claims-approved": "claim:view",
  "claims-rejected": "claim:view",
  "open-accidents": "accident:view",
  "flagged-claims": "investigation:view",
  "pending-assessments": "assessment:view",
  "active-repairs": "repair:manage",
};

const QUEUE_PERMISSION: Record<StaffDashboardQueueKind, string> = {
  "customer-verification": "customer:view",
  "premium-collection": "premium:view",
  "assigned-claim": "claim:view",
  "flagged-claim": "investigation:view",
  "pending-assessment": "assessment:view",
  "active-repair": "repair:manage",
  "settlement-approval": "settlement:approve",
  "recovery-open": "recovery:view",
};

function activityDateOnly(createdAt: string): string {
  return createdAt.slice(0, 10);
}

function customerDisplayName(
  customer: InsuranceOpsState["customers"][number]
): string {
  return `${customer.firstName} ${customer.lastName}`.trim();
}

function hasPermission(
  permissions: readonly string[] | undefined,
  permission: string
) {
  if (!permissions) return true;
  return permissions.includes(permission);
}

function buildKpiCards(
  kpis: StaffDashboardKpis,
  permissions?: readonly string[]
): StaffDashboardKpiCard[] {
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
      id: "flagged-claims",
      label: "Flagged claims",
      value: kpis.flaggedClaims,
      tone: "error",
    },
    {
      id: "pending-assessments",
      label: "Pending assessments",
      value: kpis.pendingAssessments,
      tone: "warning",
    },
    {
      id: "active-repairs",
      label: "Active repairs",
      value: kpis.activeRepairs,
      tone: "info",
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

  return cards.filter((card) =>
    hasPermission(permissions, KPI_PERMISSION[card.id])
  );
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
  const {
    today,
    activityFrom,
    activityTo,
    assignedOfficerAccountId,
    workflow = EMPTY_WORKFLOW,
    permissions,
  } = options;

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

  const flaggedFromClaims = state.claims.filter(
    (claim) => claim.status === "Investigation Pending"
  );
  const flaggedFromCases = workflow.fraudCases.filter(
    (entry) =>
      !entry.investigationStatus ||
      entry.investigationStatus === "Flagged" ||
      entry.investigationStatus === "Assigned"
  );
  const flaggedClaimIds = new Set([
    ...flaggedFromClaims.map((claim) => claim.id),
    ...flaggedFromCases.map((entry) => entry.claimId),
  ]);

  const pendingAssessmentsFromClaims = state.claims.filter(
    (claim) => claim.status === "Assessment Pending"
  );
  const pendingAssessmentsFromWorkflow = workflow.aiAssessments.filter(
    (entry) => entry.assessorDecision === "Pending"
  );
  const pendingAssessmentKeys = new Set([
    ...pendingAssessmentsFromClaims.map((claim) => claim.id),
    ...pendingAssessmentsFromWorkflow.map(
      (entry) => entry.claimId || entry.id
    ),
  ]);

  const activeRepairs = workflow.repairs.filter(
    (repair) => repair.status === "In Progress"
  );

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
    flaggedClaims: flaggedClaimIds.size,
    pendingAssessments: pendingAssessmentKeys.size,
    activeRepairs: activeRepairs.length,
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

  const flaggedQueue: StaffDashboardWorkQueueItem[] = [
    ...flaggedFromClaims.map((claim) => ({
      id: `flagged-claim-${claim.id}`,
      kind: "flagged-claim" as const,
      label: claim.referenceNumber,
      href: `/claims/${claim.id}`,
      status: claim.status,
      detail: "Flagged for investigation — not confirmed fraud",
    })),
    ...flaggedFromCases
      .filter(
        (entry) =>
          !flaggedFromClaims.some(
            (claim) =>
              claim.id === entry.claimId ||
              claim.referenceNumber === entry.claimId
          )
      )
      .map((entry) => ({
        id: `flagged-case-${entry.id}`,
        kind: "flagged-claim" as const,
        label: entry.claimId || entry.id,
        href: `/operations/investigations/${entry.id}`,
        status: entry.investigationStatus || "Flagged",
        detail: entry.reasons,
      })),
  ];

  const assessmentQueue: StaffDashboardWorkQueueItem[] = [
    ...pendingAssessmentsFromClaims.map((claim) => ({
      id: `assess-claim-${claim.id}`,
      kind: "pending-assessment" as const,
      label: claim.referenceNumber,
      href: `/claims/${claim.id}`,
      status: claim.status,
      detail: "Awaiting surveyor assessment",
    })),
    ...pendingAssessmentsFromWorkflow
      .filter(
        (entry) =>
          !pendingAssessmentsFromClaims.some(
            (claim) =>
              claim.id === entry.claimId ||
              claim.referenceNumber === entry.claimId
          )
      )
      .map((entry) => ({
        id: `assess-ai-${entry.id}`,
        kind: "pending-assessment" as const,
        label: entry.claimId || entry.id,
        href: `/operations/assessments/${entry.id}`,
        status: entry.assessorDecision,
        detail: entry.damageTypes || entry.suggestedParts || "Pending review",
      })),
  ];

  const repairQueue: StaffDashboardWorkQueueItem[] = activeRepairs.map(
    (repair) => ({
      id: `repair-${repair.id}`,
      kind: "active-repair" as const,
      label: repair.id,
      href: `/repairs`,
      status: repair.status,
      detail: `${repair.vehicle} · ${repair.damageSummary}`,
    })
  );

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
    ...flaggedQueue,
    ...assessmentQueue,
    ...repairQueue,
  ].filter((item) => hasPermission(permissions, QUEUE_PERMISSION[item.kind]));

  const claimReferenceItems: StaffDashboardClaimReferenceItem[] =
    hasPermission(permissions, "claim:view")
      ? state.claims.map((claim) => ({
          id: claim.id,
          summary: claim.description,
          date: claim.submittedAt,
          status: claim.status,
          customerId: claim.customerId,
        }))
      : [];

  const activity = hasPermission(permissions, "claim:view") ||
  hasPermission(permissions, "customer:view") ||
  hasPermission(permissions, "audit:view")
    ? [...state.activityEvents]
        .filter((event) => {
          const day = activityDateOnly(event.createdAt);
          if (activityFrom && day < activityFrom) return false;
          if (activityTo && day > activityTo) return false;
          return true;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const recentAccidents: StaffDashboardAccidentItem[] = hasPermission(
    permissions,
    "accident:view"
  )
    ? [...state.accidents]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8)
        .map((accident) => ({
          id: accident.id,
          referenceNumber: accident.referenceNumber,
          location: accident.location || accident.city,
          date: accident.accidentDate,
          status: accident.status,
        }))
    : [];

  return {
    kpis,
    kpiCards: buildKpiCards(kpis, permissions),
    workQueues,
    claimReferenceItems,
    recentAccidents,
    activity,
  };
}

const KPI_TONES = new Set<StaffDashboardKpiCard["tone"]>([
  "neutral",
  "info",
  "warning",
  "success",
  "error",
]);

const QUEUE_KINDS = new Set<StaffDashboardQueueKind>(
  Object.keys(QUEUE_PERMISSION) as StaffDashboardQueueKind[]
);

const ACTIVITY_ENTITY_TYPES = new Set<ActivityEvent["entityType"]>([
  "customer",
  "vehicle",
  "policy",
  "premium",
  "payment",
  "accident",
  "claim",
  "premium-rule",
]);

function cardTone(value: string | undefined): StaffDashboardKpiCard["tone"] {
  return value && KPI_TONES.has(value as StaffDashboardKpiCard["tone"])
    ? (value as StaffDashboardKpiCard["tone"])
    : "neutral";
}

function queueKind(value: string | undefined): StaffDashboardQueueKind {
  return value && QUEUE_KINDS.has(value as StaffDashboardQueueKind)
    ? (value as StaffDashboardQueueKind)
    : "assigned-claim";
}

function activityEntityType(value: string | undefined): ActivityEvent["entityType"] {
  const key = (value ?? "").toLowerCase() as ActivityEvent["entityType"];
  return ACTIVITY_ENTITY_TYPES.has(key) ? key : "claim";
}

export type CompanyApiDashboardPayload = {
  summaryCards?: DashboardSummaryCard[];
  workQueues?: Array<{
    id: string;
    kind: string;
    label: string;
    href: string;
    status?: string;
    detail?: string;
  }>;
  recentAccidents?: StaffDashboardAccidentItem[];
  recentActivities?: DashboardActivityItem[];
  kpis?: Partial<StaffDashboardKpis>;
};

/** Maps Nest GET /api/v1/dashboard onto the staff dashboard view model. */
export function staffDashboardFromCompanyApi(
  payload: CompanyApiDashboardPayload
): StaffDashboardModel {
  const kpiCards = (payload.summaryCards ?? []).map((card) => ({
    id: card.id,
    label: card.label,
    value: typeof card.value === "number" ? card.value : Number(card.value) || 0,
    tone: cardTone(card.tone),
  }));

  const workQueues: StaffDashboardWorkQueueItem[] = (payload.workQueues ?? []).map(
    (item) => ({
      id: item.id,
      kind: queueKind(item.kind),
      label: item.label,
      href: item.href,
      status: item.status,
      detail: item.detail,
    })
  );

  const recentAccidents = payload.recentAccidents ?? [];
  const activity: ActivityEvent[] = (payload.recentActivities ?? []).map((event) => ({
    id: event.id,
    entityType: activityEntityType(event.module),
    entityId: event.relatedRecord,
    action: event.activityType,
    summary: event.description,
    actorAccountId: event.actor ?? "",
    actorName: event.actor ?? "",
    createdAt: event.occurredAt,
  }));

  return {
    kpis: {
      customers: 0,
      pendingVerification: 0,
      moreInfoRequested: 0,
      activeOwnerships: 0,
      effectivePolicies: 0,
      premiumsDue: 0,
      premiumsOverdue: 0,
      openClaimRefs: 0,
      claimsPending: 0,
      claimsApproved: 0,
      claimsRejected: 0,
      openAccidents: 0,
      flaggedClaims: 0,
      pendingAssessments: 0,
      activeRepairs: 0,
      ...payload.kpis,
    },
    kpiCards,
    workQueues,
    claimReferenceItems: [],
    recentAccidents,
    activity,
  };
}
