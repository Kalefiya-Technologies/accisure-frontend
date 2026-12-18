import { expect, test } from "vitest";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import type { InsuranceOpsState } from "./insurance-ops-types";
import { EMPTY_WORKFLOW, type StaffWorkflowState } from "./staff-workflow-core";
import {
  deriveStaffDashboard,
  staffDashboardFromCompanyApi,
} from "./dashboard-ops-core";

const TODAY = "2026-12-04";
const OFFICER_PERMS = [
  "customer:view",
  "vehicle:view",
  "policy:view",
  "premium:view",
  "claim:view",
  "accident:view",
  "assessment:view",
  "investigation:view",
  "repair:manage",
] as const;

test("derives empty snapshot KPIs from blank InsuranceOps seed", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
    permissions: OFFICER_PERMS,
  });

  expect(dashboard.kpis.customers).toBe(0);
  expect(dashboard.kpis.pendingVerification).toBe(0);
  expect(dashboard.kpis.flaggedClaims).toBe(0);
  expect(dashboard.kpis.pendingAssessments).toBe(0);
  expect(dashboard.kpis.activeRepairs).toBe(0);
  expect(dashboard.recentAccidents).toEqual([]);
});

test("includes flagged claims, pending assessments, and active repairs cards for officers", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
    permissions: OFFICER_PERMS,
  });

  expect(dashboard.kpiCards.map((card) => card.id)).toEqual([
    "customers",
    "pending-verification",
    "active-ownerships",
    "effective-policies",
    "premiums-due",
    "premiums-overdue",
    "claims-pending",
    "claims-approved",
    "claims-rejected",
    "flagged-claims",
    "pending-assessments",
    "active-repairs",
    "open-accidents",
  ]);
});

test("hides investigation and repair KPIs without matching permissions", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
    permissions: ["claim:view", "accident:view"],
  });

  expect(dashboard.kpiCards.map((card) => card.id)).toEqual([
    "claims-pending",
    "claims-approved",
    "claims-rejected",
    "open-accidents",
  ]);
  expect(dashboard.workQueues).toEqual([]);
});

test("counts flagged claims, pending assessments, and active repairs from company-scoped workflow", () => {
  const state = createInsuranceOpsSeed();
  state.claims = [
    {
      id: "claim-1",
      referenceNumber: "CLM-1",
      customerId: "c1",
      vehicleId: "v1",
      policyId: "p1",
      accidentId: "",
      accidentDate: "2026-12-01",
      description: "Suspected staged accident",
      damageType: "Collision",
      coverageSnapshot: {
        policyNumber: "POL-1",
        productType: "Comprehensive",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        sumInsured: 100000,
        deductible: 1000,
        coverageDetails: "",
      },
      attachments: [],
      decisions: [],
      status: "Investigation Pending",
      submittedAt: "2026-12-01",
      createdBy: "USR-1",
      updatedBy: "USR-1",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      assignedOfficerAccountId: "USR-1002",
    },
    {
      id: "claim-2",
      referenceNumber: "CLM-2",
      customerId: "c1",
      vehicleId: "v1",
      policyId: "p1",
      accidentId: "",
      accidentDate: "2026-12-01",
      description: "Needs surveyor",
      damageType: "Collision",
      coverageSnapshot: {
        policyNumber: "POL-1",
        productType: "Comprehensive",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        sumInsured: 100000,
        deductible: 1000,
        coverageDetails: "",
      },
      attachments: [],
      decisions: [],
      status: "Assessment Pending",
      submittedAt: "2026-12-01",
      createdBy: "USR-1",
      updatedBy: "USR-1",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ];

  const workflow: StaffWorkflowState = {
    ...EMPTY_WORKFLOW,
    aiAssessments: [
      {
        id: "ai-1",
        claimId: "claim-2",
        accidentId: "",
        suggestedParts: "Bumper",
        damageTypes: "Front",
        severity: "Moderate",
        confidence: "0.8",
        explanation: "Supportive only",
        assessorDecision: "Pending",
        assessorNotes: "",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        createdBy: "USR-1",
      },
    ],
    repairs: [
      {
        id: "repair-1",
        claimId: "claim-3",
        assessmentId: "",
        vehicle: "Toyota Corolla",
        owner: "Owner",
        damageSummary: "Rear panel",
        garageId: "garage-1",
        awardedQuoteId: "quote-1",
        awardedBy: "USR-1",
        awardedAt: "2026-12-01T00:00:00.000Z",
        estimateAmount: "1000",
        tenderPublishedAt: "",
        tenderPublishedBy: "",
        status: "In Progress",
        progressNotes: "",
        completionReport: "",
        finalInvoice: "",
        supportingEvidence: "",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        createdBy: "USR-1",
      },
    ],
  };

  const dashboard = deriveStaffDashboard(state, {
    today: TODAY,
    workflow,
    permissions: OFFICER_PERMS,
  });

  expect(dashboard.kpis.flaggedClaims).toBe(1);
  expect(dashboard.kpis.pendingAssessments).toBe(1);
  expect(dashboard.kpis.activeRepairs).toBe(1);
  expect(dashboard.workQueues.some((row) => row.kind === "flagged-claim")).toBe(
    true
  );
  expect(
    dashboard.workQueues.some((row) => row.kind === "pending-assessment")
  ).toBe(true);
  expect(dashboard.workQueues.some((row) => row.kind === "active-repair")).toBe(
    true
  );
});

test("snapshot KPIs ignore activity date-range options", () => {
  const state = createInsuranceOpsSeed();
  const withoutRange = deriveStaffDashboard(state, {
    today: TODAY,
    permissions: OFFICER_PERMS,
  });
  const withRange = deriveStaffDashboard(state, {
    today: TODAY,
    activityFrom: "2020-01-01",
    activityTo: "2020-01-02",
    permissions: OFFICER_PERMS,
  });

  expect(withRange.kpis).toEqual(withoutRange.kpis);
  expect(withRange.kpiCards).toEqual(withoutRange.kpiCards);
});

test("filters activity by optional from/to using createdAt date portion", () => {
  const state: InsuranceOpsState = createInsuranceOpsSeed();
  state.activityEvents = [
    {
      id: "act-1",
      entityType: "customer",
      entityId: "customer-demo-001",
      customerId: "customer-demo-001",
      action: "created",
      summary: "Customer registered",
      actorAccountId: "USR-1",
      actorName: "Staff",
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      id: "act-2",
      entityType: "premium",
      entityId: "premium-demo-001",
      customerId: "customer-demo-001",
      action: "created",
      summary: "Invoice created",
      actorAccountId: "USR-1",
      actorName: "Staff",
      createdAt: "2026-12-01T12:00:00.000Z",
    },
  ];

  const filtered = deriveStaffDashboard(state, {
    today: TODAY,
    activityFrom: "2026-12-01",
    activityTo: "2026-12-31",
    permissions: OFFICER_PERMS,
  });

  expect(filtered.activity.map((item) => item.id)).toEqual(["act-2"]);
  expect(filtered.kpis.customers).toBe(0);
});

test("maps a Nest company dashboard payload onto the staff dashboard model", () => {
  const dashboard = staffDashboardFromCompanyApi({
    summaryCards: [
      {
        id: "customers",
        label: "Customers",
        value: 12,
        subtitle: "Registered policyholders",
        tone: "neutral",
        iconKey: "customers",
        requiredPermission: "customer:view",
      },
      {
        id: "pay-pending",
        label: "Pending Payments",
        value: 3,
        subtitle: "Settlements awaiting approval/payment",
        tone: "warning",
        iconKey: "clock",
        requiredPermission: "payment:view",
      },
    ],
    workQueues: [
      {
        id: "settlement-1",
        kind: "settlement-approval",
        label: "CLM-100",
        href: "/operations/settlements/s1",
        status: "SUBMITTED",
        detail: "Awaiting settlement approval",
      },
    ],
    recentAccidents: [
      {
        id: "acc-1",
        referenceNumber: "ACC-1",
        location: "Bole",
        date: "2026-12-17",
        status: "SUBMITTED",
      },
    ],
    recentActivities: [
      {
        id: "act-1",
        description: "Customer created",
        actor: "user-1",
        module: "customer",
        relatedRecord: "cust-1",
        occurredAt: "2026-12-17T10:00:00.000Z",
        activityType: "created",
        status: "recorded",
        requiredPermission: "audit:view",
      },
    ],
  });

  expect(dashboard.kpiCards).toEqual([
    { id: "customers", label: "Customers", value: 12, tone: "neutral" },
    { id: "pay-pending", label: "Pending Payments", value: 3, tone: "warning" },
  ]);
  expect(dashboard.workQueues).toEqual([
    {
      id: "settlement-1",
      kind: "settlement-approval",
      label: "CLM-100",
      href: "/operations/settlements/s1",
      status: "SUBMITTED",
      detail: "Awaiting settlement approval",
    },
  ]);
  expect(dashboard.recentAccidents).toEqual([
    {
      id: "acc-1",
      referenceNumber: "ACC-1",
      location: "Bole",
      date: "2026-12-17",
      status: "SUBMITTED",
    },
  ]);
  expect(dashboard.activity).toEqual([
    {
      id: "act-1",
      entityType: "customer",
      entityId: "cust-1",
      action: "created",
      summary: "Customer created",
      actorAccountId: "user-1",
      actorName: "user-1",
      createdAt: "2026-12-17T10:00:00.000Z",
    },
  ]);
});
