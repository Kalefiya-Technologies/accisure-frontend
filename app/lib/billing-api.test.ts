import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  nestChargeSubscription,
  nestCompanyBilling,
  nestCreateCompanyTicket,
  nestDeletePlan,
  nestListPlans,
  nestReplyPlatformTicket,
  nestRequestCancel,
  nestRequestCapacityChange,
  nestRequestPlanChange,
  nestSetPlanActive,
  nestSuspendSubscription,
  nestUpdateSubscription,
  nestUpsertPlan,
} from "./billing-api";

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("billing-api", () => {
  it("lists and upserts platform plans", async () => {
    nest.nestFetch.mockResolvedValueOnce([{ id: "p1", code: "starter", name: "Starter" }]);
    await expect(nestListPlans()).resolves.toEqual([
      expect.objectContaining({ code: "starter" }),
    ]);
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/platform/plans");

    nest.nestFetch.mockResolvedValueOnce({ id: "p2", code: "growth", name: "Growth" });
    await nestUpsertPlan({
      code: "growth",
      name: "Growth",
      monthlyPriceEtb: 9000,
      yearlyPriceEtb: 90000,
      features: ["CRM"],
    });
    expect(nest.nestFetch.mock.calls[1]?.[0]).toBe("/api/v1/platform/plans");
    expect(JSON.parse(String(nest.nestFetch.mock.calls[1]?.[1]?.body))).toMatchObject({
      code: "growth",
      monthlyPriceEtb: 9000,
    });
  });

  it("activates, deletes, updates subscriptions, and charges", async () => {
    nest.nestFetch.mockResolvedValue({});
    await nestSetPlanActive("plan-1", false);
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/platform/plans/plan-1/active");

    await nestDeletePlan("plan-1");
    expect(nest.nestFetch.mock.calls[1]?.[1]).toMatchObject({ method: "DELETE" });

    await nestUpdateSubscription("co-1", { planCode: "professional", status: "ACTIVE" });
    expect(nest.nestFetch.mock.calls[2]?.[0]).toBe("/api/v1/platform/subscriptions/co-1");

    await nestChargeSubscription("co-1");
    expect(nest.nestFetch.mock.calls[3]?.[0]).toBe(
      "/api/v1/platform/subscriptions/co-1/charge"
    );
  });

  it("loads company billing and opens a support ticket", async () => {
    nest.nestFetch.mockResolvedValueOnce({
      subscription: { planCode: "starter" },
      usage: { counts: { users: 2 } },
    });
    await expect(nestCompanyBilling()).resolves.toMatchObject({
      subscription: { planCode: "starter" },
    });
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/company/billing");

    nest.nestFetch.mockResolvedValueOnce({ referenceNumber: "TKT-2026-00001" });
    await nestCreateCompanyTicket("Export failed", "The claims export is empty.");
    expect(nest.nestFetch.mock.calls[1]?.[0]).toBe("/api/v1/company/support-tickets");

    nest.nestFetch.mockResolvedValueOnce({ status: "IN_PROGRESS" });
    await nestReplyPlatformTicket("t1", "Looking into it.", "IN_PROGRESS");
    expect(nest.nestFetch.mock.calls[2]?.[0]).toBe(
      "/api/v1/platform/support-tickets/t1/replies"
    );

    nest.nestFetch.mockResolvedValueOnce({});
    await nestRequestPlanChange("business", "MONTHLY", "NEXT_CYCLE");
    expect(nest.nestFetch.mock.calls[3]?.[0]).toBe("/api/v1/company/billing/plan-change");
    expect(JSON.parse(String(nest.nestFetch.mock.calls[3]?.[1]?.body))).toMatchObject({
      planCode: "business",
      billingPeriod: "MONTHLY",
      effective: "NEXT_CYCLE",
    });

    nest.nestFetch.mockResolvedValueOnce({});
    await nestRequestCapacityChange({ extraUsers: 3, modules: ["finance"] });
    expect(nest.nestFetch.mock.calls[4]?.[0]).toBe("/api/v1/company/billing/capacity");

    nest.nestFetch.mockResolvedValueOnce({});
    await nestRequestCancel();
    expect(nest.nestFetch.mock.calls[5]?.[1]).toMatchObject({ method: "POST" });

    nest.nestFetch.mockResolvedValueOnce({});
    await nestSuspendSubscription("co-1", "Non-payment");
    expect(nest.nestFetch.mock.calls[6]?.[0]).toBe(
      "/api/v1/platform/subscriptions/co-1/suspend"
    );
  });
});
