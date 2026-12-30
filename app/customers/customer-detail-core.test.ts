import { describe, expect, it } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import {
  buildCustomerDetail,
  buildCustomerTabItems,
  isCustomerTabActive,
  listCustomerActivity,
} from "./customer-detail-core";

describe("customer detail helpers", () => {
  it("derives related counts and effective insurance from the store", () => {
    const state = createInsuranceOpsSeed();

    expect(
      buildCustomerDetail(state, "customer-demo-001", "2026-12-03")
    ).toMatchObject({
      counts: {
        vehicles: 1,
        policies: 1,
        accidents: 1,
        claims: 0,
        documents: 0,
      },
      isInsured: true,
    });

    expect(
      buildCustomerDetail(state, "customer-demo-001", "2027-08-01")
        ?.isInsured
    ).toBe(false);
    expect(buildCustomerDetail(state, "missing", "2026-12-03")).toBeUndefined();
  });

  it("lists only the customer's activity in newest-first order", () => {
    const state = createInsuranceOpsSeed();
    state.activityEvents = [
      {
        id: "activity-other",
        entityType: "customer",
        entityId: "customer-demo-002",
        customerId: "customer-demo-002",
        action: "updated",
        summary: "Other customer updated",
        actorAccountId: "staff-1",
        actorName: "Staff User",
        createdAt: "2026-12-03T11:00:00.000Z",
      },
      {
        id: "activity-later",
        entityType: "policy",
        entityId: "policy-demo-001",
        customerId: "customer-demo-001",
        action: "activated",
        summary: "Policy activated",
        actorAccountId: "staff-1",
        actorName: "Staff User",
        createdAt: "2026-12-03T12:00:00.000Z",
      },
      {
        id: "activity-earlier",
        entityType: "customer",
        entityId: "customer-demo-001",
        customerId: "customer-demo-001",
        action: "updated",
        summary: "Customer updated",
        actorAccountId: "staff-1",
        actorName: "Staff User",
        createdAt: "2026-12-03T10:00:00.000Z",
      },
    ];

    expect(
      listCustomerActivity(state.activityEvents, "customer-demo-001").map(
        ({ id }) => id
      )
    ).toEqual(["activity-later", "activity-earlier"]);
  });

  it("builds every canonical customer detail tab route", () => {
    expect(buildCustomerTabItems("customer-demo-001")).toEqual([
      { label: "Overview", href: "/customers/customer-demo-001" },
      {
        label: "Verification",
        href: "/customers/customer-demo-001/verification",
      },
      { label: "Vehicles", href: "/customers/customer-demo-001/vehicles" },
      { label: "Policies", href: "/customers/customer-demo-001/policies" },
      { label: "Accidents", href: "/customers/customer-demo-001/accidents" },
      { label: "Claims", href: "/customers/customer-demo-001/claims" },
      { label: "Documents", href: "/customers/customer-demo-001/documents" },
      { label: "Activity", href: "/customers/customer-demo-001/activity" },
    ]);
  });

  it("matches the overview exactly and nested tab routes by prefix", () => {
    const overview = "/customers/customer-demo-001";
    const documents = `${overview}/documents`;

    expect(isCustomerTabActive(overview, overview, overview)).toBe(true);
    expect(isCustomerTabActive(documents, overview, overview)).toBe(false);
    expect(isCustomerTabActive(documents, documents, overview)).toBe(true);
    expect(
      isCustomerTabActive(`${documents}/document-1`, documents, overview)
    ).toBe(true);
  });
});
