import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  approveSettlement,
  createSettlement,
  listPayableClaims,
  listSettlements,
  mapSettlement,
  parseSettlementAmount,
  payableClaimSelectOptions,
  processSettlementPayment,
  retrySettlementPayment,
  returnSettlement,
  reverseSettlement,
  settlementDraftFromPayableClaim,
} from "./finance-api";

const STAMP = "2026-12-15T08:00:00.000Z";

const nestSettlement = {
  id: "s-1",
  insurerId: "co-1",
  claimReference: "CLM-001",
  payeeName: "Abebe Kebede",
  payeeType: "GARAGE",
  payeeAccount: null,
  paymentMethod: "Bank transfer",
  amount: "12500.50",
  currency: "ETB",
  status: "FAILED",
  notes: "Bumper repair",
  createdById: "u-maker",
  approvedById: "u-checker",
  paidAt: null,
  failedAt: STAMP,
  failureReason: "Bank timeout",
  createdAt: STAMP,
  updatedAt: STAMP,
};

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("mapSettlement", () => {
  it("maps the API row to the workflow settlement", () => {
    expect(mapSettlement(nestSettlement)).toMatchObject({
      id: "s-1",
      insurerId: "co-1",
      claimId: "CLM-001",
      kind: "Repair-based",
      amount: "12500.50 ETB",
      payee: "Abebe Kebede",
      status: "Failed",
      paymentMethod: "Bank transfer",
      preparedBy: "u-maker",
      approvedBy: "u-checker",
      paymentAuthorizedBy: "u-checker",
      lastPaymentAttemptAt: STAMP,
    });
    expect(mapSettlement(nestSettlement).breakdown).toContain("Bank timeout");
  });

  it("treats a customer payee as cash in lieu and keeps unpaid settlements unprocessed", () => {
    const row = mapSettlement({
      ...nestSettlement,
      payeeType: "CUSTOMER",
      status: "DRAFT",
      approvedById: null,
      failedAt: null,
      failureReason: null,
    });
    expect(row.kind).toBe("Cash in lieu");
    expect(row.approvedBy).toBeUndefined();
    expect(row.paymentProcessedAt).toBe("");
    expect(row.breakdown).toBe("Bumper repair");
  });
});

describe("parseSettlementAmount", () => {
  it("reads typed amounts and rejects empty or non-positive ones", () => {
    expect(parseSettlementAmount("12,500.5 ETB")).toBe(12500.5);
    expect(parseSettlementAmount("100")).toBe(100);
    expect(parseSettlementAmount("")).toBeNull();
    expect(parseSettlementAmount("0")).toBeNull();
    expect(parseSettlementAmount("abc")).toBeNull();
  });
});

describe("payable claims", () => {
  it("loads payable claims for the Prepare settlement dropdown", async () => {
    nest.nestFetch.mockResolvedValue({
      items: [
        {
          id: "clm-1",
          referenceNumber: "CLM-100",
          customerName: "Abebe Kebede",
          status: "APPROVED",
          approvedAmount: "12500.50",
          currency: "ETB",
        },
      ],
    });
    const rows = await listPayableClaims();
    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/finance/payable-claims");
    expect(rows).toEqual([
      {
        id: "clm-1",
        referenceNumber: "CLM-100",
        customerName: "Abebe Kebede",
        status: "APPROVED",
        approvedAmount: "12500.50",
        currency: "ETB",
      },
    ]);
  });

  it("builds select options and draft fields from a payable claim", () => {
    const claim = {
      id: "clm-1",
      referenceNumber: "CLM-100",
      customerName: "Abebe Kebede",
      status: "APPROVED",
      approvedAmount: "12500.50",
      currency: "ETB",
    };
    expect(payableClaimSelectOptions([claim])).toEqual([
      { value: "", label: "Select claim" },
      { value: "clm-1", label: "CLM-100 · Abebe Kebede · Approved" },
    ]);
    expect(settlementDraftFromPayableClaim(claim)).toEqual({
      payee: "Abebe Kebede",
      amount: "12500.50",
    });
  });
});

describe("settlement calls", () => {
  it("lists the company's settlements", async () => {
    nest.nestFetch.mockResolvedValue({ items: [nestSettlement], page: 1, limit: 100, total: 1 });
    const rows = await listSettlements();
    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/finance/settlements?limit=100");
    expect(rows.map((row) => row.id)).toEqual(["s-1"]);
  });

  it("creates a draft with the payee type taken from the settlement kind", async () => {
    nest.nestFetch.mockResolvedValue(nestSettlement);
    await createSettlement({
      claimId: " CLM-001 ",
      kind: "Repair-based",
      amount: "12,500.50",
      breakdown: " Bumper repair ",
      payee: " Abebe Kebede ",
      paymentMethod: "Bank transfer",
    });
    const [path, init] = nest.nestFetch.mock.calls[0];
    expect(path).toBe("/api/v1/finance/settlements");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      claimReference: "CLM-001",
      payeeName: "Abebe Kebede",
      payeeType: "GARAGE",
      paymentMethod: "Bank transfer",
      amount: 12500.5,
      notes: "Bumper repair",
    });
  });

  it("rejects an amount that is not a positive number before calling the API", async () => {
    await expect(
      createSettlement({ claimId: "CLM-1", kind: "Cash in lieu", amount: "free", breakdown: "", payee: "A" })
    ).rejects.toThrow("Enter an amount greater than zero.");
    expect(nest.nestFetch).not.toHaveBeenCalled();
  });

  it("sends approve, return, process, retry and reverse with idempotency keys where the API takes them", async () => {
    nest.nestFetch.mockResolvedValue(nestSettlement);
    await approveSettlement("s-1");
    await returnSettlement("s-1", " Invoice mismatch ");
    await processSettlementPayment("s-1");
    await retrySettlementPayment("s-1");
    await reverseSettlement("s-1", "Bank recall");

    const calls = nest.nestFetch.mock.calls.map(([path, init]) => ({
      path,
      body: init.body ? JSON.parse(init.body) : undefined,
      key: new Headers(init.headers).get("Idempotency-Key"),
    }));
    expect(calls.map((call) => call.path)).toEqual([
      "/api/v1/finance/settlements/s-1/approve",
      "/api/v1/finance/settlements/s-1/return",
      "/api/v1/finance/settlements/s-1/process",
      "/api/v1/finance/settlements/s-1/retry",
      "/api/v1/finance/settlements/s-1/reverse",
    ]);
    expect(calls[1].body).toEqual({ reason: "Invoice mismatch" });
    expect(calls[4].body).toEqual({ reason: "Bank recall" });
    for (const index of [0, 2, 3, 4]) expect(calls[index].key).toBeTruthy();
  });

  it("unwraps the settlement from a payment attempt", async () => {
    nest.nestFetch.mockResolvedValue({ settlement: nestSettlement, payout: { id: "p-1" } });
    const row = await processSettlementPayment("s-1");
    expect(row.status).toBe("Failed");
  });
});
