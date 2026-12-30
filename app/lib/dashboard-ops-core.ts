import { customerVerificationHref } from "@/app/customers/customer-list-core";
import {
  derivePremiumStatus,
  getPremiumBalanceRemaining,
  isActiveOwnership,
  isPolicyEffective,
} from "@/app/lib/insurance-ops-core";
import type {
  ChartSeriesPoint,
  DashboardActivityItem,
  DashboardChartConfig,
  DashboardSummaryCard,
  StatusTone,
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
  charts: DashboardChartConfig[];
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

  return cards.filter((card) => {
    const permission = KPI_PERMISSION[card.id as StaffDashboardKpiId];
    return Boolean(permission) && hasPermission(permissions, permission);
  });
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
const TERMINAL_CLAIM_STATUSES = new Set(["Rejected", "Settled", "Closed"]);
const OPEN_RECOVERY_STATUSES = new Set(["Open", "Notice sent", "Partial"]);

function canView(permissions: readonly string[] | undefined, permission: string) {
  return hasPermission(permissions, permission);
}

function monthKey(dateOnly: string): string {
  return dateOnly.slice(0, 7);
}

function dateOnly(value: string): string {
  return value.slice(0, 10);
}

function inDateRange(day: string, from?: string, to?: string): boolean {
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

function monthKeysBetween(fromMonth: string, toMonth: string): string[] {
  const keys: string[] = [];
  let year = Number(fromMonth.slice(0, 4));
  let month = Number(fromMonth.slice(5, 7));
  const endYear = Number(toMonth.slice(0, 4));
  const endMonth = Number(toMonth.slice(5, 7));
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return keys;
}

function intakeMonths(today: string, from?: string, to?: string): string[] {
  if (from || to) {
    return monthKeysBetween(monthKey(from || to || today), monthKey(to || from || today));
  }
  const end = monthKey(today);
  let year = Number(end.slice(0, 4));
  let month = Number(end.slice(5, 7)) - 5;
  while (month <= 0) {
    month += 12;
    year -= 1;
  }
  return monthKeysBetween(`${year}-${String(month).padStart(2, "0")}`, end);
}

function parseAmount(value: string): number {
  const amount = Number(
    String(value).replace(/,/g, "").match(/-?\d+(\.\d+)?/)?.[0]
  );
  return Number.isFinite(amount) ? amount : 0;
}

function point(
  label: string,
  value: number,
  tone: StatusTone
): ChartSeriesPoint {
  return { label, value, tone };
}

function chart(
  config: DashboardChartConfig
): DashboardChartConfig {
  return config;
}

function buildOperationalCharts(
  state: InsuranceOpsState,
  options: {
    today: string;
    activityFrom?: string;
    activityTo?: string;
    workflow: StaffWorkflowState;
    permissions?: readonly string[];
  }
): DashboardChartConfig[] {
  const { today, activityFrom, activityTo, workflow, permissions } = options;
  const charts: DashboardChartConfig[] = [];

  if (canView(permissions, "claim:view")) {
    const pending = state.claims.filter(
      (entry) =>
        PENDING_CLAIM_STATUSES.has(entry.status) &&
        entry.status !== "Investigation Pending"
    ).length;
    const flagged = state.claims.filter(
      (entry) => entry.status === "Investigation Pending"
    ).length;
    const approved = state.claims.filter((entry) =>
      APPROVED_CLAIM_STATUSES.has(entry.status)
    ).length;
    const rejected = state.claims.filter(
      (entry) => entry.status === "Rejected"
    ).length;
    const points = [
      point("Pending", pending, "warning"),
      point("Flagged", flagged, "error"),
      point("Approved", approved, "success"),
      point("Rejected", rejected, "error"),
    ].filter((entry) => entry.value > 0);
    charts.push(
      chart({
        id: "claim-status",
        title: "Claim status",
        subtitle: "Open and decided claims as of today",
        type: "donut",
        requiredPermission: "claim:view",
        points,
      })
    );
  }

  const queuePoints: ChartSeriesPoint[] = [];
  if (canView(permissions, "customer:view")) {
    queuePoints.push(
      point(
        "Verification",
        state.customers.filter(
          (customer) => customer.verificationStatus === "Pending review"
        ).length,
        "warning"
      )
    );
  }
  if (canView(permissions, "premium:view")) {
    queuePoints.push(
      point(
        "Collections",
        state.premiums.filter((premium) => {
          const status = derivePremiumStatus(
            premium,
            state.paymentTransactions,
            today
          );
          return status === "Due" || status === "Overdue";
        }).length,
        "warning"
      )
    );
  }
  if (canView(permissions, "claim:view")) {
    queuePoints.push(
      point(
        "Open claims",
        state.claims.filter(
          (entry) => !TERMINAL_CLAIM_STATUSES.has(entry.status)
        ).length,
        "info"
      )
    );
  }
  if (canView(permissions, "investigation:view")) {
    const flagged = new Set([
      ...state.claims
        .filter((entry) => entry.status === "Investigation Pending")
        .map((entry) => entry.id),
      ...workflow.fraudCases
        .filter(
          (entry) =>
            !entry.investigationStatus ||
            entry.investigationStatus === "Flagged" ||
            entry.investigationStatus === "Assigned"
        )
        .map((entry) => entry.claimId),
    ]);
    queuePoints.push(point("Flagged", flagged.size, "error"));
  }
  if (canView(permissions, "assessment:view")) {
    const pending = new Set([
      ...state.claims
        .filter((entry) => entry.status === "Assessment Pending")
        .map((entry) => entry.id),
      ...workflow.aiAssessments
        .filter((entry) => entry.assessorDecision === "Pending")
        .map((entry) => entry.claimId || entry.id),
    ]);
    queuePoints.push(point("Assessments", pending.size, "warning"));
  }
  if (canView(permissions, "repair:manage")) {
    queuePoints.push(
      point(
        "Repairs",
        workflow.repairs.filter((repair) => repair.status === "In Progress")
          .length,
        "info"
      )
    );
  }
  if (canView(permissions, "settlement:view") || canView(permissions, "settlement:approve")) {
    queuePoints.push(
      point(
        "Settlements",
        workflow.settlements.filter((entry) => entry.status === "Submitted")
          .length,
        "warning"
      )
    );
  }
  if (canView(permissions, "recovery:view")) {
    queuePoints.push(
      point(
        "Recoveries",
        workflow.recoveries.filter((entry) =>
          OPEN_RECOVERY_STATUSES.has(entry.status)
        ).length,
        "info"
      )
    );
  }
  if (queuePoints.length > 0) {
    charts.push(
      chart({
        id: "open-work",
        title: "Open work",
        subtitle: "Items waiting in operational queues",
        type: "bar-horizontal",
        requiredPermission: "dashboard:view",
        points: queuePoints.filter((entry) => entry.value > 0),
      })
    );
  }

  const moneyPoints: ChartSeriesPoint[] = [];
  if (canView(permissions, "premium:view")) {
    const collected = state.paymentTransactions
      .filter((payment) =>
        inDateRange(dateOnly(payment.paidDate), activityFrom, activityTo)
      )
      .reduce((sum, payment) => sum + payment.amount, 0);
    const overdue = state.premiums
      .filter(
        (premium) =>
          derivePremiumStatus(premium, state.paymentTransactions, today) ===
          "Overdue"
      )
      .reduce(
        (sum, premium) =>
          sum + getPremiumBalanceRemaining(premium, state.paymentTransactions),
        0
      );
    moneyPoints.push(
      point("Collected", collected, "success"),
      point("Overdue", overdue, "error")
    );
  }
  if (canView(permissions, "settlement:view") || canView(permissions, "payment:view")) {
    const payouts = workflow.settlements
      .filter(
        (entry) =>
          entry.status === "Paid" &&
          inDateRange(
            dateOnly(entry.paymentProcessedAt || entry.updatedAt),
            activityFrom,
            activityTo
          )
      )
      .reduce((sum, entry) => sum + parseAmount(entry.amount), 0);
    moneyPoints.push(point("Payouts", payouts, "info"));
  }
  if (moneyPoints.length > 0) {
    charts.push(
      chart({
        id: "money",
        title: "Money",
        subtitle: "Premiums collected, overdue balances, and claim payouts",
        type: "bar",
        requiredPermission: "premium:view",
        points: moneyPoints.some((entry) => entry.value > 0) ? moneyPoints : [],
      })
    );
  }

  const showAccidents = canView(permissions, "accident:view");
  const showClaims = canView(permissions, "claim:view");
  if (showAccidents || showClaims) {
    const months = intakeMonths(today, activityFrom, activityTo);
    const accidentCounts = months.map(
      (month) =>
        state.accidents.filter(
          (entry) =>
            monthKey(entry.accidentDate) === month &&
            inDateRange(entry.accidentDate, activityFrom, activityTo)
        ).length
    );
    const claimCounts = months.map(
      (month) =>
        state.claims.filter((entry) => {
          const day = dateOnly(entry.submittedAt);
          return (
            monthKey(day) === month &&
            inDateRange(day, activityFrom, activityTo)
          );
        }).length
    );
    const hasIntake =
      accidentCounts.some((value) => value > 0) ||
      claimCounts.some((value) => value > 0);
    charts.push(
      chart({
        id: "intake",
        title: "Accident and claim trends",
        subtitle: "Reports opened by month in the selected range",
        type: "area",
        requiredPermission: showAccidents ? "accident:view" : "claim:view",
        points: [],
        series: hasIntake
          ? [
              ...(showAccidents
                ? [
                    {
                      id: "accidents",
                      label: "Accidents",
                      tone: "info" as const,
                      points: months.map((month, index) =>
                        point(month, accidentCounts[index], "info")
                      ),
                    },
                  ]
                : []),
              ...(showClaims
                ? [
                    {
                      id: "claims",
                      label: "Claims",
                      tone: "accent" as const,
                      points: months.map((month, index) =>
                        point(month, claimCounts[index], "accent")
                      ),
                    },
                  ]
                : []),
            ]
          : undefined,
      })
    );
  }

  return charts;
}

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
    charts: buildOperationalCharts(state, {
      today,
      activityFrom,
      activityTo,
      workflow,
      permissions,
    }),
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
    charts: [],
    workQueues,
    claimReferenceItems: [],
    recentAccidents,
    activity,
  };
}
