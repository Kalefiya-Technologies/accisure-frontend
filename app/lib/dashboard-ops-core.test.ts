import { expect, test } from "vitest";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import type { InsuranceOpsState } from "./insurance-ops-types";
import { deriveStaffDashboard } from "./dashboard-ops-core";

const TODAY = "2026-12-04";

test("derives snapshot KPIs from InsuranceOps seed for a fixed today", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
  });

  expect(dashboard.kpis.customers).toBe(2);
  expect(dashboard.kpis.pendingVerification).toBe(1);
  expect(dashboard.kpis.moreInfoRequested).toBe(0);
  expect(dashboard.kpis.activeOwnerships).toBe(2);
  expect(dashboard.kpis.effectivePolicies).toBe(1);
  expect(dashboard.kpis.premiumsDue).toBe(1);
  expect(dashboard.kpis.premiumsOverdue).toBe(0);
  expect(dashboard.kpis.openClaimRefs).toBe(1);
});

test("omits more-info KPI count of zero from optionalCards but keeps pending", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
  });

  expect(dashboard.kpiCards.map((card) => card.id)).toEqual([
    "customers",
    "pending-verification",
    "active-ownerships",
    "effective-policies",
    "premiums-due",
    "premiums-overdue",
    "open-claim-refs",
  ]);
  expect(dashboard.kpiCards.some((card) => card.id === "more-info-requested")).toBe(
    false
  );
});

test("includes more-info KPI card only when any customers need more info", () => {
  const state = createInsuranceOpsSeed();
  state.customers[0] = {
    ...state.customers[0],
    verificationStatus: "More info requested",
  };

  const dashboard = deriveStaffDashboard(state, { today: TODAY });

  expect(dashboard.kpis.moreInfoRequested).toBe(1);
  expect(dashboard.kpiCards.some((card) => card.id === "more-info-requested")).toBe(
    true
  );
});

test("omits open-claim-refs KPI card when claimRefs is empty", () => {
  const state = createInsuranceOpsSeed();
  state.claimRefs = [];

  const dashboard = deriveStaffDashboard(state, { today: TODAY });

  expect(dashboard.kpis.openClaimRefs).toBe(0);
  expect(dashboard.kpiCards.some((card) => card.id === "open-claim-refs")).toBe(
    false
  );
});

test("snapshot KPIs ignore activity date-range options", () => {
  const state = createInsuranceOpsSeed();
  const withoutRange = deriveStaffDashboard(state, { today: TODAY });
  const withRange = deriveStaffDashboard(state, {
    today: TODAY,
    activityFrom: "2020-01-01",
    activityTo: "2020-01-02",
  });

  expect(withRange.kpis).toEqual(withoutRange.kpis);
  expect(withRange.kpiCards).toEqual(withoutRange.kpiCards);
});

test("builds verification and premium collection queue rows only", () => {
  const state = createInsuranceOpsSeed();
  state.premiums[0] = { ...state.premiums[0], dueDate: "2026-11-01" };

  const dashboard = deriveStaffDashboard(state, { today: TODAY });

  expect(dashboard.workQueues.map((row) => row.id)).toEqual([
    "verify-customer-demo-002",
    "collect-premium-demo-001",
  ]);
  expect(dashboard.workQueues[0]).toMatchObject({
    kind: "customer-verification",
    href: "/customers/customer-demo-002/verification",
    label: expect.stringContaining("Jonah"),
  });
  expect(dashboard.workQueues[1]).toMatchObject({
    kind: "premium-collection",
    href: "/premiums/premium-demo-001",
    status: "Overdue",
  });
  expect(
    dashboard.workQueues.every(
      (row) =>
        row.kind === "customer-verification" ||
        row.kind === "premium-collection"
    )
  ).toBe(true);
});

test("lists claim references as display-only queue items without inventing actions", () => {
  const dashboard = deriveStaffDashboard(createInsuranceOpsSeed(), {
    today: TODAY,
  });

  expect(dashboard.claimReferenceItems).toEqual([
    {
      id: "claim-demo-001",
      summary: "Rear bumper collision assessment",
      date: "2026-11-22",
      status: "Under review",
      customerId: "customer-demo-001",
    },
  ]);
  expect(dashboard.claimReferenceItems.every((item) => !("href" in item))).toBe(
    true
  );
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
  });

  expect(filtered.activity.map((item) => item.id)).toEqual(["act-2"]);
  expect(filtered.kpis.customers).toBe(2);
});
