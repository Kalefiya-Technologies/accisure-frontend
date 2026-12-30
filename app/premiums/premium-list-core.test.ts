import { describe, expect, test } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import type { InsuranceOpsState, PaymentTransaction } from "@/app/lib/insurance-ops-types";
import {
  buildPremiumListRows,
  canCloseOpenPremium,
  canRecordPaymentAgainstStatus,
  filterPremiumListRows,
  listPolicyPremiums,
  summarizePremiumListRows,
} from "./premium-list-core";

function withPartialPayment(): InsuranceOpsState {
  const seed = createInsuranceOpsSeed();
  const payment: PaymentTransaction = {
    id: "payment-demo-001",
    premiumId: "premium-demo-001",
    amount: 180,
    currency: "USD",
    paymentReference: "RCPT-180",
    paidDate: "2026-12-01",
    recordedBy: "staff-1",
    createdAt: "2026-12-01T12:00:00.000Z",
  };
  return {
    ...seed,
    paymentTransactions: [payment],
  };
}

describe("buildPremiumListRows paid and balance columns", () => {
  test("seeded Due invoice shows zero paid and full balance", () => {
    const rows = buildPremiumListRows(createInsuranceOpsSeed(), "2026-12-03");
    const seeded = rows.find((row) => row.premium.id === "premium-demo-001");
    expect(seeded).toBeTruthy();
    expect(seeded?.amountPaid).toBe(0);
    expect(seeded?.balanceRemaining).toBe(480);
    expect(seeded?.displayStatus).toBe("Due");
    expect(seeded?.policyNumber).toBe("POL-ACC-1001");
  });

  test("partial payment reduces balance while retaining amount paid", () => {
    const rows = buildPremiumListRows(withPartialPayment(), "2026-12-03");
    const seeded = rows.find((row) => row.premium.id === "premium-demo-001");
    expect(seeded?.amountPaid).toBe(180);
    expect(seeded?.balanceRemaining).toBe(300);
    expect(seeded?.displayStatus).toBe("Due");
  });

  test("Waived invoice keeps amount paid and reports balance 0", () => {
    const seed = withPartialPayment();
    const state: InsuranceOpsState = {
      ...seed,
      premiums: seed.premiums.map((premium) =>
        premium.id === "premium-demo-001"
          ? { ...premium, status: "Waived" as const }
          : premium
      ),
    };
    const rows = buildPremiumListRows(state, "2026-12-03");
    const waived = rows.find((row) => row.premium.id === "premium-demo-001");
    expect(waived?.amountPaid).toBe(180);
    expect(waived?.balanceRemaining).toBe(0);
    expect(waived?.displayStatus).toBe("Waived");
  });
});

describe("premium list helpers", () => {
  test("lists premiums for a policy", () => {
    const rows = listPolicyPremiums(
      createInsuranceOpsSeed(),
      "policy-demo-001",
      "2026-12-03"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].premium.invoiceNumber).toBe("POL-ACC-1001-INV-001");
  });

  test("filters by status and query", () => {
    const rows = buildPremiumListRows(createInsuranceOpsSeed(), "2026-12-03");
    expect(
      filterPremiumListRows(rows, { query: "INV-001", status: "Due" })
    ).toHaveLength(1);
    expect(
      filterPremiumListRows(rows, { query: "", status: "Paid" })
    ).toHaveLength(0);
  });

  test("gates record/close eligibility by status and paid amount", () => {
    expect(canRecordPaymentAgainstStatus("Due")).toBe(true);
    expect(canRecordPaymentAgainstStatus("Overdue")).toBe(true);
    expect(canRecordPaymentAgainstStatus("Paid")).toBe(false);
    expect(canCloseOpenPremium("Due", 100, 480)).toBe(true);
    expect(canCloseOpenPremium("Due", 480, 480)).toBe(false);
    expect(canCloseOpenPremium("Paid", 480, 480)).toBe(false);
  });

  test("summarizes invoice counts and balances for KPI cards", () => {
    const summary = summarizePremiumListRows([
      {
        premium: {
          id: "premium-a",
          policyId: "policy-a",
          customerId: "customer-a",
          dueDate: "2026-11-01",
          amount: 500,
          currency: "ETB",
          periodLabel: "Annual",
          status: "Overdue",
          invoiceNumber: "INV-A",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        displayStatus: "Overdue",
        amountPaid: 100,
        balanceRemaining: 400,
        customer: undefined,
        customerName: "Ada",
        policy: undefined,
        policyNumber: "POL-A",
        transactions: [],
      },
      {
        premium: {
          id: "premium-b",
          policyId: "policy-b",
          customerId: "customer-b",
          dueDate: "2026-12-20",
          amount: 200,
          currency: "ETB",
          periodLabel: "Annual",
          status: "Due",
          invoiceNumber: "INV-B",
          createdAt: "2026-02-01T00:00:00.000Z",
          updatedAt: "2026-02-01T00:00:00.000Z",
        },
        displayStatus: "Due",
        amountPaid: 80,
        balanceRemaining: 120,
        customer: undefined,
        customerName: "Bea",
        policy: undefined,
        policyNumber: "POL-B",
        transactions: [],
      },
    ]);
    expect(summary).toEqual({
      totalInvoices: 2,
      totalCollected: 180,
      outstandingBalance: 520,
      overdueInvoices: 1,
      currency: "ETB",
    });
  });
});
