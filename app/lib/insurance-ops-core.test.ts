import { describe, expect, it } from "vitest";
import {
  actorHasPermission,
  addCalendarMonths,
  customerHasBlockingRelations,
  derivePolicyStatus,
  derivePremiumStatus,
  findCustomerDuplicates,
  getPremiumAmountPaid,
  getPremiumBalanceRemaining,
  hasActiveOwnerConflict,
  hasOverlappingActivePolicy,
  isActiveOwnership,
  isPolicyEffective,
  normalizeVin,
  samePhysicalIdentity,
  sourceHasActivePolicies,
  splitPremiumSchedule,
} from "./insurance-ops-core";
import type {
  Customer,
  InsuranceOpsState,
  PaymentTransaction,
  Policy,
  Premium,
  Vehicle,
} from "./insurance-ops-types";

describe("isActiveOwnership", () => {
  const base: Vehicle = {
    id: "v1",
    customerId: "c1",
    registrationNumber: "AA-1",
    make: "Toyota",
    model: "Corolla",
    year: 2020,
    color: "White",
    vehicleType: "Private",
    ownershipStartDate: "2026-01-01",
    verificationStatus: "Verified",
    status: "Active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  it("treats start inclusive and end exclusive", () => {
    expect(isActiveOwnership(base, "2026-01-01")).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-14"
      )
    ).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-15"
      )
    ).toBe(false);
  });

  it("requires status Active", () => {
    expect(
      isActiveOwnership({ ...base, status: "Inactive" }, "2026-06-01")
    ).toBe(false);
  });

  it("rejects ownership that has not started", () => {
    expect(
      isActiveOwnership(
        { ...base, ownershipStartDate: "2027-01-01" },
        "2026-12-01"
      )
    ).toBe(false);
  });
});

describe("findCustomerDuplicates", () => {
  it("matches normalized email phone and id number", () => {
    const customers: Customer[] = [
      {
        id: "c1",
        firstName: "A",
        lastName: "B",
        email: "a@example.com",
        phone: "0911000000",
        address: "x",
        region: "y",
        city: "z",
        identificationType: "National ID",
        identificationNumber: "ID-1",
        verificationStatus: "Unverified",
        accountStatus: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      findCustomerDuplicates(customers, {
        email: " A@Example.com ",
        phone: "0911000000",
        identificationNumber: "ID-1",
      })
    ).toHaveLength(1);
  });
});

describe("hasActiveOwnerConflict", () => {
  it("ignores blank VINs for VIN matching but flags plate conflicts", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      hasActiveOwnerConflict(vehicles, { registrationNumber: "aa-1" })
    ).toBe(true);
    expect(normalizeVin(undefined)).toBeUndefined();
    expect(normalizeVin("  ")).toBeUndefined();
  });

  it("does not conflict on blank VINs when plates differ", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        vin: "  ",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];

    expect(
      hasActiveOwnerConflict(vehicles, {
        registrationNumber: "BB-2",
        vin: "",
      })
    ).toBe(false);
  });

  it("conflicts on a nonblank VIN when plates differ", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        vin: "vin-123",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];

    expect(
      hasActiveOwnerConflict(vehicles, {
        registrationNumber: "BB-2",
        vin: " VIN-123 ",
      })
    ).toBe(true);
  });
});

describe("samePhysicalIdentity", () => {
  it("matches normalized plates even when VINs differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: " aa-1 ", vin: "VIN-1" },
        { registrationNumber: "AA-1", vin: "VIN-2" }
      )
    ).toBe(true);
  });

  it("matches nonblank normalized VINs even when plates differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: "AA-1", vin: " vin-1 " },
        { registrationNumber: "BB-2", vin: "VIN-1" }
      )
    ).toBe(true);
  });

  it("does not match blank VINs when plates differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: "AA-1", vin: " " },
        { registrationNumber: "BB-2" }
      )
    ).toBe(false);
  });
});

describe("addCalendarMonths", () => {
  it("steps date-only months", () => {
    expect(addCalendarMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});

const policy: Policy = {
  id: "p1",
  policyNumber: "POL-1",
  customerId: "c1",
  vehicleId: "v1",
  insuranceCompanyId: "ic1",
  productType: "Comprehensive",
  coverageDetails: "x",
  sumInsured: 100000,
  deductible: 1000,
  startDate: "2026-11-01",
  endDate: "2027-10-31",
  status: "Active",
  createdAt: "",
  updatedAt: "",
};

const vehicle: Vehicle = {
  id: "v1",
  customerId: "c1",
  registrationNumber: "AA-1",
  make: "Toyota",
  model: "Corolla",
  year: 2020,
  color: "White",
  vehicleType: "Private",
  ownershipStartDate: "2026-01-01",
  verificationStatus: "Verified",
  status: "Active",
  createdAt: "",
  updatedAt: "",
};

const premium: Premium = {
  id: "pr1",
  policyId: "p1",
  customerId: "c1",
  dueDate: "2026-01-01",
  amount: 1000,
  currency: "ETB",
  periodLabel: "Annual",
  status: "Due",
  invoiceNumber: "INV-1",
  createdAt: "",
  updatedAt: "",
};

const partialPayment: PaymentTransaction = {
  id: "t1",
  premiumId: "pr1",
  amount: 400,
  currency: "ETB",
  paymentReference: "R1",
  paidDate: "2026-01-02",
  recordedBy: "u1",
  createdAt: "",
};

describe("isPolicyEffective", () => {
  it("requires Active status and an inclusive date window", () => {
    expect(isPolicyEffective(policy, "2026-10-31")).toBe(false);
    expect(isPolicyEffective(policy, "2026-11-01")).toBe(true);
    expect(isPolicyEffective(policy, "2027-10-31")).toBe(true);
    expect(
      isPolicyEffective({ ...policy, status: "Cancelled" }, "2026-12-01")
    ).toBe(false);
  });
});

describe("derivePolicyStatus", () => {
  it("expires only Active policies whose end date has passed", () => {
    expect(derivePolicyStatus(policy, "2027-11-01")).toBe("Expired");
    expect(
      derivePolicyStatus(
        { ...policy, status: "Cancelled", endDate: "2026-01-01" },
        "2027-11-01"
      )
    ).toBe("Cancelled");
    expect(derivePolicyStatus(policy, "2027-10-31")).toBe("Active");
  });
});

describe("hasOverlappingActivePolicy", () => {
  it("detects overlap across ownership records for the same physical vehicle", () => {
    const priorOwnership = vehicle;
    const currentOwnership = {
      ...vehicle,
      id: "v2",
      customerId: "c2",
      registrationNumber: " aa-1 ",
    };
    const candidate = {
      ...policy,
      id: "p2",
      vehicleId: "v2",
      startDate: "2027-10-31",
      endDate: "2028-10-30",
    };

    expect(
      hasOverlappingActivePolicy(
        [policy],
        [priorOwnership, currentOwnership],
        candidate
      )
    ).toBe(true);
  });

  it("ignores excluded, inactive, different-product, and non-overlapping policies", () => {
    const candidate = { ...policy, id: "p2" };
    expect(
      hasOverlappingActivePolicy([policy], [vehicle], candidate, "p1")
    ).toBe(false);
    expect(
      hasOverlappingActivePolicy(
        [{ ...policy, status: "Cancelled" }],
        [vehicle],
        candidate
      )
    ).toBe(false);
    expect(
      hasOverlappingActivePolicy(
        [{ ...policy, productType: "Third-party" }],
        [vehicle],
        candidate
      )
    ).toBe(false);
    expect(
      hasOverlappingActivePolicy(
        [{ ...policy, endDate: "2026-10-31" }],
        [vehicle],
        candidate
      )
    ).toBe(false);
  });
});

describe("splitPremiumSchedule", () => {
  it("uses minor-unit floor and puts remainder on first installments", () => {
    const parts = splitPremiumSchedule({
      totalPremium: 1000,
      currency: "ETB",
      installmentCount: 3,
      firstDueDate: "2026-01-15",
      periodLabel: "Monthly",
    });

    expect(parts).toEqual([
      { amount: 333.34, dueDate: "2026-01-15" },
      { amount: 333.33, dueDate: "2026-02-15" },
      { amount: 333.33, dueDate: "2026-03-15" },
    ]);
    expect(parts.reduce((sum, part) => sum + part.amount, 0)).toBe(1000);
  });
});

describe("premium payment helpers", () => {
  it("sums matching transactions and computes open balance", () => {
    expect(
      getPremiumAmountPaid("pr1", [
        partialPayment,
        { ...partialPayment, id: "t2", premiumId: "other", amount: 900 },
      ])
    ).toBe(400);
    expect(getPremiumBalanceRemaining(premium, [partialPayment])).toBe(600);
  });

  it.each(["Paid", "Waived", "Cancelled"] as const)(
    "returns zero balance for terminal %s status",
    (status) => {
      expect(
        getPremiumBalanceRemaining(
          { ...premium, status },
          [partialPayment]
        )
      ).toBe(0);
    }
  );

  it("derives Paid and Overdue while preserving terminal statuses", () => {
    expect(
      derivePremiumStatus(
        premium,
        [{ ...partialPayment, amount: 1000 }],
        "2026-01-02"
      )
    ).toBe("Paid");
    expect(derivePremiumStatus(premium, [partialPayment], "2026-01-02")).toBe(
      "Overdue"
    );
    expect(derivePremiumStatus(premium, [], "2026-01-01")).toBe("Due");
    expect(
      derivePremiumStatus(
        { ...premium, status: "Waived" },
        [],
        "2026-01-02"
      )
    ).toBe("Waived");
  });
});

describe("delete, transfer, and permission guards", () => {
  const emptyState: InsuranceOpsState = {
    version: 2,
    customers: [],
    vehicles: [],
    policies: [],
    premiums: [],
    paymentTransactions: [],
    documents: [],
    verificationHistory: [],
    activityEvents: [],
    insuranceCompanies: [],
    accidentRefs: [],
    claimRefs: [],
  };

  it("blocks customer deletion for any related collection", () => {
    expect(customerHasBlockingRelations(emptyState, "c1")).toBe(false);
    expect(
      customerHasBlockingRelations(
        { ...emptyState, vehicles: [vehicle] },
        "c1"
      )
    ).toBe(true);
    expect(
      customerHasBlockingRelations(
        {
          ...emptyState,
          premiums: [premium],
          paymentTransactions: [partialPayment],
        },
        "c1"
      )
    ).toBe(true);
    expect(
      customerHasBlockingRelations(
        {
          ...emptyState,
          activityEvents: [
            {
              id: "a1",
              entityType: "customer",
              entityId: "c1",
              customerId: "c1",
              action: "updated",
              summary: "Updated",
              actorAccountId: "u1",
              actorName: "User",
              createdAt: "",
            },
          ],
        },
        "c1"
      )
    ).toBe(true);
  });

  it("detects stored Active policies on the source ownership", () => {
    expect(sourceHasActivePolicies([policy], "v1")).toBe(true);
    expect(
      sourceHasActivePolicies([{ ...policy, status: "Expired" }], "v1")
    ).toBe(false);
  });

  it("checks exact actor permission membership", () => {
    const actor = {
      accountId: "u1",
      name: "User",
      permissions: ["policy:activate"],
    };
    expect(actorHasPermission(actor, "policy:activate")).toBe(true);
    expect(actorHasPermission(actor, "policy:cancel")).toBe(false);
  });
});
