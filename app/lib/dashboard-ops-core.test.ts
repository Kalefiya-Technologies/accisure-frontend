import { expect, test } from "vitest";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import type {
  Accident,
  Claim,
  Customer,
  InsuranceOpsState,
  Premium,
} from "./insurance-ops-types";
import {
  EMPTY_WORKFLOW,
  type Settlement,
  type StaffWorkflowState,
} from "./staff-workflow-core";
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
  "settlement:view",
  "recovery:view",
] as const;

function claim(overrides: Partial<Claim> & Pick<Claim, "id" | "status">): Claim {
  return {
    referenceNumber: overrides.id.toUpperCase(),
    customerId: "c1",
    vehicleId: "v1",
    policyId: "p1",
    accidentId: "",
    accidentDate: "2026-12-01",
    description: "Collision",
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
    submittedAt: "2026-12-01",
    createdBy: "USR-1",
    updatedBy: "USR-1",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function accident(overrides: Partial<Accident> & Pick<Accident, "id" | "accidentDate">): Accident {
  return {
    referenceNumber: overrides.id.toUpperCase(),
    accidentTime: "08:00",
    location: "Bole",
    region: "Addis Ababa",
    city: "Addis Ababa",
    roadDescription: "",
    accidentType: "Rear-End Collision",
    description: "Bumper",
    reportingCustomerId: "c1",
    driver: { name: "Abebe" },
    otherParties: [],
    witnesses: [],
    involvedVehicles: [{ registrationNumber: "AA-1" }],
    anotherPartyInvolved: false,
    status: "Submitted",
    attachments: [],
    createdBy: "USR-1",
    updatedBy: "USR-1",
    createdAt: `${overrides.accidentDate}T00:00:00.000Z`,
    updatedAt: `${overrides.accidentDate}T00:00:00.000Z`,
    ...overrides,
  };
}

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
  expect(dashboard.charts).toEqual([]);
});

test("exposes four empty operational charts when the company has no records", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
    permissions: OFFICER_PERMS,
  });

  expect(dashboard.charts.map((chart) => chart.id)).toEqual([
    "claim-status",
    "open-work",
    "money",
    "intake",
  ]);
  expect(dashboard.charts.map((chart) => chart.type)).toEqual([
    "donut",
    "bar-horizontal",
    "bar",
    "area",
  ]);
  expect(
    dashboard.charts.every(
      (chart) => chart.points.length === 0 && !chart.series?.length
    )
  ).toBe(true);
});

test("omits operational charts the caller cannot view", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
    permissions: ["customer:view"],
  });

  expect(dashboard.charts.map((chart) => chart.id)).toEqual(["open-work"]);
});

test("builds a claim-status donut from mutually exclusive claim buckets", () => {
  const state = createInsuranceOpsSeed();
  state.claims = [
    claim({ id: "c-pending", status: "Under Review" }),
    claim({ id: "c-flagged", status: "Investigation Pending" }),
    claim({ id: "c-approved", status: "Approved" }),
    claim({ id: "c-rejected", status: "Rejected" }),
    claim({ id: "c-closed", status: "Closed" }),
  ];

  const dashboard = deriveStaffDashboard(state, {
    today: TODAY,
    permissions: OFFICER_PERMS,
  });
  const donut = dashboard.charts.find((chart) => chart.id === "claim-status");

  expect(donut?.points).toEqual([
    { label: "Pending", value: 1, tone: "warning" },
    { label: "Flagged", value: 1, tone: "error" },
    { label: "Approved", value: 1, tone: "success" },
    { label: "Rejected", value: 1, tone: "error" },
  ]);
});

test("counts open work by operational queue, not assigned officer", () => {
  const state = createInsuranceOpsSeed();
  state.customers = [
    {
      id: "c-pending",
      firstName: "Ada",
      lastName: "Owner",
      email: "ada@example.com",
      phone: "0911000001",
      address: "One Street",
      region: "Addis Ababa",
      city: "Addis Ababa",
      identificationType: "National ID",
      identificationNumber: "ID-1",
      verificationStatus: "Pending review",
      accountStatus: "Active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    } satisfies Customer,
  ];
  state.premiums = [
    {
      id: "pr-overdue",
      policyId: "p1",
      customerId: "c-pending",
      dueDate: "2026-11-01",
      amount: 400,
      currency: "ETB",
      periodLabel: "Annual",
      status: "Due",
      invoiceNumber: "INV-1",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    } satisfies Premium,
  ];
  state.claims = [claim({ id: "c-open", status: "Submitted" })];
  const workflow: StaffWorkflowState = {
    ...EMPTY_WORKFLOW,
    settlements: [
      {
        id: "s-wait",
        claimId: "c-open",
        kind: "Cash in lieu",
        amount: "1000",
        breakdown: "",
        preparedBy: "USR-1",
        payee: "Ada",
        status: "Submitted",
        paymentMethod: "",
        paymentReference: "",
        paymentProcessedAt: "",
        paymentAuthorizedBy: "",
        lastPaymentAttemptAt: "",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      } satisfies Settlement,
    ],
    recoveries: [
      {
        id: "r-open",
        claimId: "c-open",
        thirdParty: "Other insurer",
        amountToRecover: 500,
        amountReceived: 0,
        correspondence: "",
        status: "Open",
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
  const openWork = dashboard.charts.find((chart) => chart.id === "open-work");

  expect(openWork?.points).toEqual([
    { label: "Verification", value: 1, tone: "warning" },
    { label: "Collections", value: 1, tone: "warning" },
    { label: "Open claims", value: 1, tone: "info" },
    { label: "Settlements", value: 1, tone: "warning" },
    { label: "Recoveries", value: 1, tone: "info" },
  ]);
});

test("summarises collected premiums, overdue balances, and paid settlements", () => {
  const state = createInsuranceOpsSeed();
  state.premiums = [
    {
      id: "pr-1",
      policyId: "p1",
      customerId: "c1",
      dueDate: "2026-11-01",
      amount: 1000,
      currency: "ETB",
      periodLabel: "Annual",
      status: "Due",
      invoiceNumber: "INV-1",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
  ];
  state.paymentTransactions = [
    {
      id: "pay-1",
      premiumId: "pr-1",
      amount: 400,
      currency: "ETB",
      paymentReference: "R1",
      paidDate: "2026-11-15",
      recordedBy: "USR-1",
      createdAt: "2026-11-15T00:00:00.000Z",
    },
  ];
  const workflow: StaffWorkflowState = {
    ...EMPTY_WORKFLOW,
    settlements: [
      {
        id: "s-paid",
        claimId: "c1",
        kind: "Cash in lieu",
        amount: "2500.00",
        breakdown: "",
        preparedBy: "USR-1",
        payee: "Ada",
        status: "Paid",
        paymentMethod: "Bank",
        paymentReference: "PAY-1",
        paymentProcessedAt: "2026-12-01T00:00:00.000Z",
        paymentAuthorizedBy: "USR-2",
        lastPaymentAttemptAt: "2026-12-01T00:00:00.000Z",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      } satisfies Settlement,
    ],
  };

  const dashboard = deriveStaffDashboard(state, {
    today: TODAY,
    workflow,
    permissions: OFFICER_PERMS,
  });
  const money = dashboard.charts.find((chart) => chart.id === "money");

  expect(money?.points).toEqual([
    { label: "Collected", value: 400, tone: "success" },
    { label: "Overdue", value: 600, tone: "error" },
    { label: "Payouts", value: 2500, tone: "info" },
  ]);
});

test("intake area counts accidents and claims by month in the activity range", () => {
  const state = createInsuranceOpsSeed();
  state.accidents = [accident({ id: "a-1", accidentDate: "2026-11-10" })];
  state.claims = [
    claim({
      id: "c-1",
      status: "Submitted",
      submittedAt: "2026-12-02",
    }),
  ];

  const dashboard = deriveStaffDashboard(state, {
    today: TODAY,
    activityFrom: "2026-11-01",
    activityTo: "2026-12-31",
    permissions: OFFICER_PERMS,
  });
  const intake = dashboard.charts.find((chart) => chart.id === "intake");

  expect(intake?.series).toEqual([
    {
      id: "accidents",
      label: "Accidents",
      tone: "info",
      points: [
        { label: "2026-11", value: 1, tone: "info" },
        { label: "2026-12", value: 0, tone: "info" },
      ],
    },
    {
      id: "claims",
      label: "Claims",
      tone: "accent",
      points: [
        { label: "2026-11", value: 0, tone: "accent" },
        { label: "2026-12", value: 1, tone: "accent" },
      ],
    },
  ]);
});

test("date range filters intake and collections, not claim-status or overdue", () => {
  const state = createInsuranceOpsSeed();
  state.claims = [
    claim({
      id: "c-1",
      status: "Approved",
      submittedAt: "2026-11-02",
    }),
  ];
  state.premiums = [
    {
      id: "pr-1",
      policyId: "p1",
      customerId: "c1",
      dueDate: "2026-11-01",
      amount: 1000,
      currency: "ETB",
      periodLabel: "Annual",
      status: "Due",
      invoiceNumber: "INV-1",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
  ];
  state.paymentTransactions = [
    {
      id: "pay-1",
      premiumId: "pr-1",
      amount: 400,
      currency: "ETB",
      paymentReference: "R1",
      paidDate: "2026-11-15",
      recordedBy: "USR-1",
      createdAt: "2026-11-15T00:00:00.000Z",
    },
  ];
  state.accidents = [accident({ id: "a-1", accidentDate: "2026-11-10" })];

  const dashboard = deriveStaffDashboard(state, {
    today: TODAY,
    activityFrom: "2026-12-01",
    activityTo: "2026-12-31",
    permissions: OFFICER_PERMS,
  });

  expect(
    dashboard.charts.find((chart) => chart.id === "claim-status")?.points
  ).toEqual([{ label: "Approved", value: 1, tone: "success" }]);
  expect(
    dashboard.charts.find((chart) => chart.id === "money")?.points
  ).toEqual([
    { label: "Collected", value: 0, tone: "success" },
    { label: "Overdue", value: 600, tone: "error" },
    { label: "Payouts", value: 0, tone: "info" },
  ]);
  expect(
    dashboard.charts.find((chart) => chart.id === "intake")?.points
  ).toEqual([]);
  expect(
    dashboard.charts.find((chart) => chart.id === "intake")?.series
  ).toBeUndefined();
});
