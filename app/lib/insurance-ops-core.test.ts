import { describe, expect, it } from "vitest";
import {
  activatePolicy,
  actorHasPermission,
  addCustomerDocument,
  addCalendarMonths,
  addDays,
  nextPolicyTerm,
  canCallerViewClaim,
  seesOnlyReferredClaims,
  cancelPolicy,
  cancelPremium,
  assignClaimOfficer,
  createClaim,
  createCustomer,
  listEligiblePoliciesForClaim,
  createPolicy,
  renewPolicy,
  createPremium,
  createVehicle,
  customerHasBlockingRelations,
  decideCustomerVerification,
  deleteCustomer,
  derivePolicyStatus,
  derivePremiumStatus,
  findCustomerDuplicates,
  findOpenClaimsForTriplet,
  getPremiumAmountPaid,
  getPremiumBalanceRemaining,
  hasActiveOwnerConflict,
  hasActiveOwnerOverlap,
  hasOverlappingActivePolicy,
  isActiveOwnership,
  isOpenClaimStatus,
  isPolicyEffective,
  linkPortalAccount,
  listVisibleClaims,
  normalizePoliciesOnRead,
  normalizeVin,
  recordClaimDecision,
  recordClaimEvaluation,
  recordClaimReview,
  recordPremiumPayment,
  samePhysicalIdentity,
  setCustomerAccountStatus,
  setVehicleStatus,
  setVehicleVerificationStatus,
  sourceHasActivePolicies,
  splitPremiumSchedule,
  submitCustomerForReview,
  transferVehicle,
  unlinkPortalAccount,
  updateCustomer,
  updatePolicy,
  updateVehicle,
  waivePremium,
} from "./insurance-ops-core";
import type {
  Customer,
  InsuranceOpsState,
  OpsActor,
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

describe("hasActiveOwnerOverlap", () => {
  const owner: Vehicle = {
    id: "a",
    customerId: "c1",
    registrationNumber: "AA-1",
    make: "T",
    model: "C",
    year: 2020,
    color: "W",
    vehicleType: "Private",
    ownershipStartDate: "2026-03-01",
    verificationStatus: "Verified",
    status: "Active",
    createdAt: "",
    updatedAt: "",
  };
  const identity = { registrationNumber: "AA-1" };

  it("flags periods that run into a later owner and allows touching ones", () => {
    expect(
      hasActiveOwnerOverlap([owner], identity, { start: "2026-01-01" })
    ).toBe(true);
    expect(
      hasActiveOwnerOverlap([owner], identity, {
        start: "2026-01-01",
        end: "2026-04-01",
      })
    ).toBe(true);
    expect(
      hasActiveOwnerOverlap([owner], identity, {
        start: "2026-01-01",
        end: "2026-03-01",
      })
    ).toBe(false);
    const ended = { ...owner, ownershipEndDate: "2026-06-01" };
    expect(
      hasActiveOwnerOverlap([ended], identity, { start: "2026-06-01" })
    ).toBe(false);
    expect(
      hasActiveOwnerOverlap([ended], identity, { start: "2026-05-31" })
    ).toBe(true);
  });

  it("ignores the excluded row, inactive rows, other vehicles and empty periods", () => {
    const window = { start: "2026-04-01" };
    expect(hasActiveOwnerOverlap([owner], identity, window, "a")).toBe(false);
    expect(
      hasActiveOwnerOverlap([{ ...owner, status: "Inactive" }], identity, window)
    ).toBe(false);
    expect(
      hasActiveOwnerOverlap([owner], { registrationNumber: "BB-2" }, window)
    ).toBe(false);
    expect(
      hasActiveOwnerOverlap([owner], identity, {
        start: "2026-04-01",
        end: "2026-04-01",
      })
    ).toBe(false);
  });

  it("matches the same physical vehicle by VIN", () => {
    expect(
      hasActiveOwnerOverlap(
        [{ ...owner, registrationNumber: "ZZ-9", vin: "VIN1" }],
        { registrationNumber: "AA-1", vin: "vin1" },
        { start: "2026-04-01" }
      )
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

describe("nextPolicyTerm", () => {
  it("starts the day after the old end and keeps the same day span", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(nextPolicyTerm("2026-02-01", "2027-01-31")).toEqual({
      startDate: "2027-02-01",
      endDate: "2028-01-31",
    });
    expect(nextPolicyTerm("2026-11-01", "2027-10-31")).toEqual({
      startDate: "2027-11-01",
      endDate: "2028-10-30",
    });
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
    version: 4,
    customers: [],
    vehicles: [],
    policies: [],
    premiums: [],
    paymentTransactions: [],
    documents: [],
    verificationHistory: [],
    activityEvents: [],
    insuranceCompanies: [],
    accidents: [],
    claims: [],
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

describe("permission-gated domain mutations", () => {
  const actor: OpsActor = {
    accountId: "staff-1",
    name: "Staff User",
    permissions: [
      "customer:create",
      "customer:edit",
      "customer:manage-status",
      "customer:verify",
      "vehicle:create",
      "vehicle:edit",
      "vehicle:verify",
      "policy:create",
      "policy:edit",
      "policy:activate",
      "policy:cancel",
      "premium:create",
      "premium:record-payment",
      "premium:waive",
      "premium:cancel",
    ],
  };

  const owner: Customer = {
    id: "c1",
    firstName: "Ada",
    lastName: "Owner",
    email: "ada@example.com",
    phone: "0911000001",
    address: "One Street",
    region: "Addis Ababa",
    city: "Addis Ababa",
    identificationType: "National ID",
    identificationNumber: "ID-1",
    verificationStatus: "Verified",
    accountStatus: "Active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  const nextOwner: Customer = {
    ...owner,
    id: "c2",
    firstName: "Grace",
    email: "grace@example.com",
    phone: "0911000002",
    identificationNumber: "ID-2",
  };

  const ownedVehicle: Vehicle = {
    ...vehicle,
    ownershipStartDate: "2026-01-01",
  };

  const draftPolicy: Policy = {
    ...policy,
    status: "Draft",
    startDate: "2026-11-01",
    endDate: "2027-10-31",
  };

  const emptyState = (): InsuranceOpsState => ({
    version: 4,
    customers: [],
    vehicles: [],
    policies: [],
    premiums: [],
    paymentTransactions: [],
    documents: [],
    verificationHistory: [],
    activityEvents: [],
    insuranceCompanies: [],
    accidents: [],
    claims: [],
  });

  it("creates only a customer and records acknowledged duplicate ids", () => {
    const state = { ...emptyState(), customers: [owner] };
    const payload = {
      firstName: "Ada",
      lastName: "Duplicate",
      email: " ADA@example.com ",
      phone: "0911999999",
      address: "Two Street",
      region: "Addis Ababa",
      city: "Addis Ababa",
      identificationType: "National ID" as const,
      identificationNumber: "ID-NEW",
    };

    const rejected = createCustomer(state, actor, payload);
    expect(rejected.result.ok).toBe(false);
    expect(rejected.result.ok ? [] : rejected.result.duplicates).toEqual([
      owner,
    ]);
    expect(rejected.state).toBe(state);

    const created = createCustomer(state, actor, payload, {
      acknowledgeDuplicates: true,
      reviewedDuplicateIds: ["c1"],
    });
    expect(created.result.ok).toBe(true);
    expect(created.state.customers).toHaveLength(2);
    expect(created.state.vehicles).toEqual([]);
    expect(created.state.policies).toEqual([]);
    expect(created.state.activityEvents.at(-1)?.meta?.reviewedDuplicateIds).toBe(
      "c1"
    );
  });

  it("requires acknowledged duplicate ids to exactly match detected customers", () => {
    const samePhone = {
      ...nextOwner,
      phone: "0911000001",
    };
    const state = { ...emptyState(), customers: [owner, samePhone] };
    const payload = {
      firstName: "Duplicate",
      lastName: "Customer",
      email: "ada@example.com",
      phone: "0911000001",
      address: "Two Street",
      region: "Addis Ababa",
      city: "Addis Ababa",
      identificationType: "National ID" as const,
      identificationNumber: "ID-NEW",
    };

    for (const reviewedDuplicateIds of [
      undefined,
      [],
      ["c1"],
      ["unrelated"],
      ["c1", "c2", "unrelated"],
    ]) {
      const result = createCustomer(state, actor, payload, {
        acknowledgeDuplicates: true,
        reviewedDuplicateIds,
      });
      expect(result.result.ok).toBe(false);
      expect(result.state).toBe(state);
    }

    const accepted = createCustomer(state, actor, payload, {
      acknowledgeDuplicates: true,
      reviewedDuplicateIds: ["c2", "c1"],
    });
    expect(accepted.result.ok).toBe(true);
    expect(
      accepted.state.activityEvents.at(-1)?.meta?.reviewedDuplicateIds
    ).toBe("c2,c1");
  });

  it("applies duplicate acknowledgement validation to customer updates", () => {
    const state = { ...emptyState(), customers: [owner, nextOwner] };
    const rejected = updateCustomer(
      state,
      actor,
      "c2",
      { email: owner.email },
      { acknowledgeDuplicates: true, reviewedDuplicateIds: ["unrelated"] }
    );
    expect(rejected.result.ok).toBe(false);
    expect(rejected.state).toBe(state);

    const accepted = updateCustomer(
      state,
      actor,
      "c2",
      { email: owner.email },
      { acknowledgeDuplicates: true, reviewedDuplicateIds: ["c1"] }
    );
    expect(accepted.result.ok).toBe(true);
  });

  it("supports customer edit, status, verification, portal, and document flows", () => {
    let state: InsuranceOpsState = {
      ...emptyState(),
      customers: [{ ...owner, verificationStatus: "Unverified" as const }],
    };

    state = updateCustomer(state, actor, "c1", {
      city: "Bahir Dar",
    }).state;
    state = setCustomerAccountStatus(state, actor, "c1", "Suspended").state;
    state = submitCustomerForReview(state, actor, "c1").state;
    state = decideCustomerVerification(
      state,
      actor,
      "c1",
      "Approve",
      "Documents match"
    ).state;
    const linked = linkPortalAccount(state, actor, "c1", {
      id: "portal-1",
      email: " ADA@EXAMPLE.COM ",
      role: "Vehicle Owner",
    });
    expect(linked.result.ok).toBe(true);
    state = linked.state;
    state = unlinkPortalAccount(state, actor, "c1").state;
    state = addCustomerDocument(state, actor, "c1", {
      fileName: "id.pdf",
      fileType: "application/pdf",
      sizeBytes: 123,
      purpose: "Identity",
      storageRef: "demo://id.pdf",
    }).state;

    expect(state.customers[0]).toMatchObject({
      city: "Bahir Dar",
      accountStatus: "Suspended",
      verificationStatus: "Verified",
    });
    expect(state.customers[0]).not.toHaveProperty("linkedAccountId");
    expect(state.verificationHistory).toHaveLength(1);
    expect(state.documents[0].customerId).toBe("c1");
    expect(
      linkPortalAccount(state, actor, "c1", {
        id: "portal-2",
        email: "other@example.com",
        role: "Vehicle Owner",
      }).result.ok
    ).toBe(false);
  });

  it("keeps the picked file out of stored document metadata", () => {
    const state = { ...emptyState(), customers: [owner] };
    const added = addCustomerDocument(state, actor, "c1", {
      fileName: "id.pdf",
      fileType: "application/pdf",
      sizeBytes: 3,
      purpose: "National ID scan",
      storageRef: "local://identification/id.pdf",
      file: new Blob(["pdf"]),
    });

    expect(added.result.ok).toBe(true);
    expect(added.state.documents[0]).not.toHaveProperty("file");
  });

  it.each(["Unverified", "More info requested"] as const)(
    "submits a customer for review from %s",
    (verificationStatus) => {
      const state = {
        ...emptyState(),
        customers: [{ ...owner, verificationStatus }],
      };
      const submitted = submitCustomerForReview(state, actor, "c1");
      expect(submitted.result.ok).toBe(true);
      expect(submitted.state.customers[0].verificationStatus).toBe(
        "Pending review"
      );
    }
  );

  it.each(["Verified", "Rejected", "Pending review"] as const)(
    "rejects review submission from %s",
    (verificationStatus) => {
      const state = {
        ...emptyState(),
        customers: [{ ...owner, verificationStatus }],
      };
      const submitted = submitCustomerForReview(state, actor, "c1");
      expect(submitted.result.ok).toBe(false);
      expect(submitted.state).toBe(state);
    }
  );

  it("decides a verification only while the customer is Pending review", () => {
    const pending = {
      ...emptyState(),
      customers: [{ ...owner, verificationStatus: "Pending review" as const }],
    };
    const decided = decideCustomerVerification(
      pending,
      actor,
      "c1",
      "Reject",
      "ID unreadable"
    );
    expect(decided.result.ok).toBe(true);
    expect(decided.state.customers[0].verificationStatus).toBe("Rejected");
    expect(decided.state.verificationHistory).toHaveLength(1);
  });

  it.each([
    "Unverified",
    "Verified",
    "Rejected",
    "More info requested",
  ] as const)("rejects a verification decision from %s", (verificationStatus) => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, verificationStatus }],
    };
    const decided = decideCustomerVerification(
      state,
      actor,
      "c1",
      "Approve",
      "Documents match"
    );
    expect(decided.result.ok).toBe(false);
    expect(decided.state).toBe(state);
  });

  it("requires a note for a verification decision", () => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, verificationStatus: "Pending review" as const }],
    };
    const decided = decideCustomerVerification(
      state,
      actor,
      "c1",
      "Approve",
      "   "
    );
    expect(decided.result.ok).toBe(false);
    expect(decided.state).toBe(state);
  });

  it("unlinks the portal account when the customer email changes", () => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, linkedAccountId: "portal-1" }],
    };
    const changed = updateCustomer(state, actor, "c1", {
      email: "new@example.com",
    });
    expect(changed.result.ok).toBe(true);
    expect(changed.state.customers[0].email).toBe("new@example.com");
    expect(changed.state.customers[0]).not.toHaveProperty("linkedAccountId");
    expect(changed.state.activityEvents.map((event) => event.action)).toEqual([
      "updated",
      "portal-unlinked",
    ]);
  });

  it("keeps the portal link when the email is unchanged", () => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, linkedAccountId: "portal-1" }],
    };
    const changed = updateCustomer(state, actor, "c1", {
      email: ` ${owner.email.toUpperCase()} `,
      city: "Bahir Dar",
    });
    expect(changed.result.ok).toBe(true);
    expect(changed.state.customers[0].linkedAccountId).toBe("portal-1");
    expect(changed.state.activityEvents.map((event) => event.action)).toEqual([
      "updated",
    ]);
  });

  it("clears the date of birth when the update sets it to undefined", () => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, dateOfBirth: "1990-05-01" }],
    };
    const changed = updateCustomer(state, actor, "c1", {
      dateOfBirth: undefined,
    });
    expect(changed.result.ok).toBe(true);
    expect(changed.state.customers[0].dateOfBirth).toBeUndefined();
  });

  it("supports vehicle creation, edits, and gated statuses", () => {
    let state = { ...emptyState(), customers: [owner] };
    const created = createVehicle(state, actor, {
      customerId: "c1",
      registrationNumber: "NEW-1",
      make: "Honda",
      model: "Civic",
      year: 2025,
      color: "Blue",
      vehicleType: "Private",
      ownershipStartDate: "2026-02-01",
    });
    expect(created.result.ok).toBe(true);
    const vehicleId = created.result.ok ? created.result.id! : "";
    state = created.state;
    state = updateVehicle(state, actor, vehicleId, { color: "Black" }).state;
    state = setVehicleVerificationStatus(
      state,
      actor,
      vehicleId,
      "Verified"
    ).state;
    state = setVehicleStatus(state, actor, vehicleId, "Inactive").state;

    expect(state.vehicles[0]).toMatchObject({
      color: "Black",
      verificationStatus: "Verified",
      status: "Inactive",
    });
  });

  it("blocks transfer with an Active policy, then preserves historical policy linkage after cancellation", () => {
    const state = {
      ...emptyState(),
      customers: [owner, nextOwner],
      vehicles: [ownedVehicle],
      policies: [policy],
    };

    const blocked = transferVehicle(state, actor, "v1", {
      toCustomerId: "c2",
      transferDate: "2027-11-01",
    });
    expect(blocked.result.ok).toBe(false);
    expect(blocked.state).toBe(state);

    const cancelled = cancelPolicy(state, actor, "p1");
    const transferred = transferVehicle(cancelled.state, actor, "v1", {
      toCustomerId: "c2",
      transferDate: "2027-11-01",
    });
    expect(transferred.result.ok).toBe(true);
    expect(transferred.state.vehicles).toHaveLength(2);
    expect(transferred.state.vehicles[0]).toMatchObject({
      ownershipEndDate: "2027-11-01",
      status: "Inactive",
    });
    expect(transferred.state.vehicles[1]).toMatchObject({
      customerId: "c2",
      ownershipStartDate: "2027-11-01",
      verificationStatus: "Pending",
      status: "Active",
    });
    expect(transferred.state.policies[0].vehicleId).toBe("v1");
  });

  describe("ownership periods", () => {
    const laterOwner: Vehicle = {
      ...ownedVehicle,
      id: "later",
      customerId: "c2",
      ownershipStartDate: "2026-03-01",
    };
    const stateWith = (...vehicles: Vehicle[]): InsuranceOpsState => ({
      ...emptyState(),
      customers: [owner, nextOwner],
      vehicles,
    });
    const newVehicle = (ownershipStartDate: string) => ({
      customerId: "c1",
      registrationNumber: laterOwner.registrationNumber,
      make: "Honda",
      model: "Civic",
      year: 2025,
      color: "Blue",
      vehicleType: "Private" as const,
      ownershipStartDate,
    });

    it("rejects a backdated open-ended vehicle that runs into a later active owner", () => {
      const state = stateWith(laterOwner);
      const result = createVehicle(state, actor, newVehicle("2026-01-01"));
      expect(result.result.ok).toBe(false);
      expect(result.state).toBe(state);
    });

    it("allows a vehicle that starts when an earlier owner ended", () => {
      const state = stateWith({
        ...laterOwner,
        ownershipStartDate: "2026-01-01",
        ownershipEndDate: "2026-03-01",
      });
      expect(
        createVehicle(state, actor, newVehicle("2026-03-01")).result.ok
      ).toBe(true);
      expect(
        createVehicle(state, actor, newVehicle("2026-02-28")).result.ok
      ).toBe(false);
    });

    it("rejects extending an ownership end date over a later active owner", () => {
      const state = stateWith(
        { ...ownedVehicle, ownershipEndDate: "2026-03-01" },
        laterOwner
      );
      const extended = updateVehicle(state, actor, "v1", {
        ownershipEndDate: "2026-04-01",
      });
      expect(extended.result.ok).toBe(false);
      expect(extended.state).toBe(state);
      expect(
        updateVehicle(state, actor, "v1", { color: "Black" }).result.ok
      ).toBe(true);
    });

    it("rejects an ownership end date before the start date", () => {
      const state = stateWith(ownedVehicle);
      expect(
        updateVehicle(state, actor, "v1", { ownershipEndDate: "2025-12-31" })
          .result.ok
      ).toBe(false);
    });

    it("rejects reactivating an ended row that overlaps another active owner", () => {
      const state = stateWith(
        {
          ...ownedVehicle,
          status: "Inactive",
          ownershipEndDate: "2026-04-01",
        },
        laterOwner
      );
      const result = setVehicleStatus(state, actor, "v1", "Active");
      expect(result.result.ok).toBe(false);
      expect(result.state).toBe(state);
    });

    it("rejects a transfer whose new period overlaps another active owner", () => {
      const state = stateWith(ownedVehicle, {
        ...laterOwner,
        ownershipStartDate: "2026-09-01",
      });
      const result = transferVehicle(state, actor, "v1", {
        toCustomerId: "c2",
        transferDate: "2026-06-01",
      });
      expect(result.result.ok).toBe(false);
      expect(result.state).toBe(state);
    });
  });

  it("creates and updates Draft policies and normalizes expired Active policies", () => {
    let state = {
      ...emptyState(),
      customers: [owner],
      vehicles: [ownedVehicle],
    };
    const created = createPolicy(state, actor, {
      policyNumber: "POL-NEW",
      customerId: "c1",
      vehicleId: "v1",
      insuranceCompanyId: "ic1",
      productType: "Comprehensive",
      coverageDetails: "Initial",
      sumInsured: 100000,
      deductible: 1000,
      startDate: "2026-11-01",
      endDate: "2027-10-31",
    });
    expect(created.result.ok).toBe(true);
    const policyId = created.result.ok ? created.result.id! : "";
    state = updatePolicy(created.state, actor, policyId, {
      coverageDetails: "Updated",
    }).state;
    expect(state.policies[0]).toMatchObject({
      status: "Draft",
      coverageDetails: "Updated",
    });

    const normalized = normalizePoliciesOnRead(
      { ...state, policies: [{ ...state.policies[0], status: "Active" }] },
      "2027-11-01"
    );
    expect(normalized.policies[0].status).toBe("Expired");
  });

  it("leaves premiums unchanged when activation verification gates fail", () => {
    const state = {
      ...emptyState(),
      customers: [{ ...owner, verificationStatus: "Unverified" as const }],
      vehicles: [{ ...ownedVehicle, verificationStatus: "Pending" as const }],
      policies: [draftPolicy],
    };

    const activated = activatePolicy(state, actor, "p1", {
      totalPremium: 1000,
      currency: "ETB",
      installmentCount: 2,
      firstDueDate: "2026-11-01",
      periodLabel: "Installment",
    });
    expect(activated.result.ok).toBe(false);
    expect(activated.state).toBe(state);
    expect(activated.state.premiums).toEqual([]);
  });

  it("activates a verified policy and creates invoices totaling the schedule", () => {
    const state = {
      ...emptyState(),
      customers: [owner],
      vehicles: [ownedVehicle],
      policies: [draftPolicy],
    };

    const activated = activatePolicy(state, actor, "p1", {
      totalPremium: 1000,
      currency: "ETB",
      installmentCount: 3,
      firstDueDate: "2026-11-01",
      periodLabel: "Monthly",
    });
    expect(activated.result.ok).toBe(true);
    expect(activated.state.policies[0].status).toBe("Active");
    expect(
      activated.state.premiums.reduce(
        (sum, invoice) => sum + invoice.amount,
        0
      )
    ).toBe(1000);
    expect(activated.state.premiums).toHaveLength(3);
  });

  it.each([
    { totalPremium: 0.004, installmentCount: 1 },
    { totalPremium: 0.02, installmentCount: 3 },
  ])(
    "rejects a schedule that rounds below one minor unit per installment: %o",
    ({ totalPremium, installmentCount }) => {
      const state = {
        ...emptyState(),
        customers: [owner],
        vehicles: [ownedVehicle],
        policies: [draftPolicy],
      };
      const activated = activatePolicy(state, actor, "p1", {
        totalPremium,
        currency: "ETB",
        installmentCount,
        firstDueDate: "2026-11-01",
        periodLabel: "Installment",
      });
      expect(activated.result.ok).toBe(false);
      expect(activated.state).toBe(state);
      expect(activated.state.premiums).toEqual([]);
    }
  );

  it("blocks activation for an overlapping Active policy on the same physical vehicle", () => {
    const priorOwnership = {
      ...ownedVehicle,
      id: "v-old",
      customerId: "c2",
      status: "Inactive" as const,
      ownershipEndDate: "2026-11-01",
    };
    const state = {
      ...emptyState(),
      customers: [owner, nextOwner],
      vehicles: [ownedVehicle, priorOwnership],
      policies: [
        draftPolicy,
        {
          ...policy,
          id: "p-old",
          customerId: "c2",
          vehicleId: "v-old",
        },
      ],
    };

    const activated = activatePolicy(state, actor, "p1", {
      totalPremium: 1000,
      currency: "ETB",
      installmentCount: 1,
      firstDueDate: "2026-11-01",
      periodLabel: "Annual",
    });
    expect(activated.result.ok).toBe(false);
    expect(activated.state.premiums).toEqual([]);
  });

  it("renews an Active policy into a Draft for the next term", () => {
    const state = {
      ...emptyState(),
      customers: [owner],
      vehicles: [ownedVehicle],
      policies: [policy],
    };
    const renewed = renewPolicy(state, actor, "p1");
    expect(renewed.result.ok).toBe(true);
    const renewedId = renewed.result.ok ? renewed.result.id : undefined;
    const draft = renewed.state.policies.find((row) => row.id === renewedId);
    expect(draft).toMatchObject({
      status: "Draft",
      customerId: "c1",
      vehicleId: "v1",
      startDate: "2027-11-01",
      endDate: "2028-10-30",
      renewedFromPolicyId: "p1",
    });
    expect(
      renewPolicy(renewed.state, actor, "p1").result
    ).toMatchObject({ ok: false });
  });

  it("renews an Expired policy into a Draft for the next term", () => {
    const expired: Policy = {
      ...policy,
      status: "Expired",
      startDate: "2025-11-01",
      endDate: "2026-10-31",
    };
    const state = {
      ...emptyState(),
      customers: [owner],
      vehicles: [ownedVehicle],
      policies: [expired],
    };
    const renewed = renewPolicy(state, actor, "p1");
    expect(renewed.result.ok).toBe(true);
    const renewedId = renewed.result.ok ? renewed.result.id : undefined;
    expect(
      renewed.state.policies.find((row) => row.id === renewedId)
    ).toMatchObject({
      status: "Draft",
      startDate: "2026-11-01",
      endDate: "2027-10-31",
      renewedFromPolicyId: "p1",
    });
  });

  it.each(["Draft", "Pending", "Cancelled"] as const)(
    "refuses to renew a %s policy",
    (status) => {
      const state = {
        ...emptyState(),
        customers: [owner],
        vehicles: [ownedVehicle],
        policies: [{ ...policy, status }],
      };
      const renewed = renewPolicy(state, actor, "p1");
      expect(renewed.result.ok).toBe(false);
      expect(renewed.state.policies).toHaveLength(1);
    }
  );

  it("requires policy:cancel rather than policy:edit to cancel", () => {
    const state = { ...emptyState(), policies: [policy] };
    const editOnly = { ...actor, permissions: ["policy:edit"] };
    expect(cancelPolicy(state, editOnly, "p1").result.ok).toBe(false);
    expect(cancelPolicy(state, actor, "p1").state.policies[0].status).toBe(
      "Cancelled"
    );
  });

  it.each(["Draft", "Pending", "Active"] as const)(
    "allows cancellation from %s",
    (status) => {
      const state = {
        ...emptyState(),
        policies: [{ ...policy, status }],
      };
      const cancelled = cancelPolicy(state, actor, "p1");
      expect(cancelled.result.ok).toBe(true);
      expect(cancelled.state.policies[0].status).toBe("Cancelled");
    }
  );

  it.each(["Expired", "Cancelled"] as const)(
    "rejects cancellation from %s",
    (status) => {
      const state = {
        ...emptyState(),
        policies: [{ ...policy, status }],
      };
      const cancelled = cancelPolicy(state, actor, "p1");
      expect(cancelled.result.ok).toBe(false);
      expect(cancelled.state).toBe(state);
    }
  );

  it("rejects manual invoices for non-Active policies", () => {
    const state = { ...emptyState(), policies: [draftPolicy] };
    const created = createPremium(state, actor, {
      policyId: "p1",
      dueDate: "2026-11-01",
      amount: 1000,
      currency: "ETB",
      periodLabel: "Annual",
    });
    expect(created.result.ok).toBe(false);
    expect(created.state.premiums).toEqual([]);
  });

  it("records partial and full payments but rejects overpayment", () => {
    const state = {
      ...emptyState(),
      policies: [policy],
      premiums: [premium],
    };
    const partial = recordPremiumPayment(state, actor, "pr1", {
      amount: 400,
      paidDate: "2026-01-02",
      paymentReference: "PAY-1",
    });
    expect(partial.result.ok).toBe(true);
    expect(partial.state.premiums[0].status).toBe("Due");

    const overpay = recordPremiumPayment(partial.state, actor, "pr1", {
      amount: 601,
      paidDate: "2026-01-03",
      paymentReference: "PAY-OVER",
    });
    expect(overpay.result.ok).toBe(false);
    expect(overpay.state).toBe(partial.state);

    const full = recordPremiumPayment(partial.state, actor, "pr1", {
      amount: 600,
      paidDate: "2026-01-03",
      paymentReference: "PAY-2",
    });
    expect(full.result.ok).toBe(true);
    expect(full.state.premiums[0]).toMatchObject({
      status: "Paid",
      paidDate: "2026-01-03",
    });
    expect(full.state.paymentTransactions).toHaveLength(2);
  });

  it("rejects payments that round below one minor unit", () => {
    const state = {
      ...emptyState(),
      policies: [policy],
      premiums: [premium],
    };
    const payment = recordPremiumPayment(state, actor, "pr1", {
      amount: 0.004,
      paidDate: "2026-01-02",
      paymentReference: "PAY-TINY",
    });
    expect(payment.result.ok).toBe(false);
    expect(payment.state).toBe(state);
    expect(payment.state.paymentTransactions).toEqual([]);
  });

  it("waives and cancels open premiums", () => {
    const state = { ...emptyState(), policies: [policy], premiums: [premium] };
    expect(waivePremium(state, actor, "pr1").state.premiums[0].status).toBe(
      "Waived"
    );
    expect(cancelPremium(state, actor, "pr1").state.premiums[0].status).toBe(
      "Cancelled"
    );
  });

  it("blocks deleting a customer with relations and deletes an unrelated customer", () => {
    const related = {
      ...emptyState(),
      customers: [owner, nextOwner],
      vehicles: [ownedVehicle],
    };
    const blocked = deleteCustomer(related, actor, "c1");
    expect(blocked.result.ok).toBe(false);
    expect(blocked.state).toBe(related);

    const deleted = deleteCustomer(related, actor, "c2");
    expect(deleted.result.ok).toBe(true);
    expect(deleted.state.customers.map((customer) => customer.id)).toEqual([
      "c1",
    ]);
  });
});

/** Historical demo rows the claim tests were written against. The shared seed is an empty baseline. */
function createInsuranceOpsSeed(): InsuranceOpsState {
  const stamp = "2026-10-12T09:00:00.000Z";
  return {
    version: 4,
    customers: [
      {
        id: "customer-demo-001",
        firstName: "Maya",
        lastName: "Lin",
        email: "owner@accisure.com",
        phone: "15552014401",
        address: "18 Cedar Avenue",
        region: "Central",
        city: "Fairview",
        identificationType: "Driver License",
        identificationNumber: "DL-ACC-1001",
        verificationStatus: "Verified",
        accountStatus: "Active",
        linkedAccountId: "USR-1001",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    vehicles: [
      {
        id: "vehicle-demo-001",
        customerId: "customer-demo-001",
        registrationNumber: "ACC-1042",
        make: "Toyota",
        model: "RAV4",
        year: 2023,
        color: "Silver",
        vehicleType: "Private",
        ownershipStartDate: "2025-08-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    policies: [
      {
        id: "policy-demo-001",
        policyNumber: "POL-ACC-1001",
        customerId: "customer-demo-001",
        vehicleId: "vehicle-demo-001",
        insuranceCompanyId: "insurer-demo-001",
        productType: "Comprehensive",
        coverageDetails: "Comprehensive motor cover",
        sumInsured: 32000,
        deductible: 500,
        currency: "ETB",
        startDate: "2026-08-01",
        endDate: "2027-07-31",
        status: "Active",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    premiums: [],
    paymentTransactions: [],
    documents: [],
    verificationHistory: [],
    activityEvents: [],
    insuranceCompanies: [{ id: "insurer-demo-001", name: "Harbor Mutual" }],
    accidents: [
      {
        id: "accident-demo-001",
        referenceNumber: "ACC-2026-001",
        accidentDate: "2026-11-20",
        accidentTime: "14:35",
        location: "Cedar Avenue & 4th Street",
        region: "Central",
        city: "Fairview",
        roadDescription: "Signalized intersection",
        accidentType: "Rear-End Collision",
        description: "Stopped at a red light and struck from behind.",
        reportingCustomerId: "customer-demo-001",
        driver: { name: "Maya Lin" },
        otherParties: [],
        witnesses: [],
        involvedVehicles: [
          {
            vehicleId: "vehicle-demo-001",
            registrationNumber: "ACC-1042",
            ownerCustomerId: "customer-demo-001",
          },
        ],
        anotherPartyInvolved: true,
        status: "Reviewed",
        attachments: [],
        createdBy: "USR-2001",
        updatedBy: "USR-2001",
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: "accident-demo-002",
        referenceNumber: "ACC-2026-002",
        accidentDate: "2026-12-01",
        accidentTime: "08:10",
        location: "Riverton Industrial Park",
        region: "North",
        city: "Riverton",
        roadDescription: "Private parking aisle",
        accidentType: "Parking / Stationary Impact",
        description: "Door struck while parked.",
        reportingCustomerId: "customer-demo-001",
        driver: { name: "Maya Lin" },
        otherParties: [],
        witnesses: [],
        involvedVehicles: [],
        anotherPartyInvolved: false,
        status: "Submitted",
        attachments: [],
        createdBy: "USR-2001",
        updatedBy: "USR-2001",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    claims: [],
  };
}

describe("createClaim and claim visibility", () => {
  const staff: OpsActor = {
    accountId: "USR-2001",
    name: "Elena Rostova",
    permissions: [
      "claim:view",
      "claim:create",
      "claim:edit",
      "claim:evaluate",
      "claim:review",
      "claim:approve",
      "claim:assign",
    ],
  };

  const ownerViewer: OpsActor = {
    accountId: "USR-1001",
    name: "Maya Lin",
    permissions: ["claim:view"],
  };

  function validInput() {
    return {
      accidentId: "accident-demo-001",
      policyId: "policy-demo-001",
      vehicleId: "vehicle-demo-001",
      submittedAt: "2026-11-22",
      description: "Rear bumper damage claim after reviewed accident.",
      damageType: "Rear-End Collision",
    };
  }

  it("registers a claim from a Reviewed accident with coverage snapshot", () => {
    const state = createInsuranceOpsSeed();
    const beforeAccident = state.accidents.find(
      (entry) => entry.id === "accident-demo-001"
    );
    const result = createClaim(state, staff, validInput());

    expect(result.result.ok).toBe(true);
    expect(result.state.claims).toHaveLength(1);
    const claim = result.state.claims[0];
    expect(claim.referenceNumber).toBe("CLM-2026-001");
    expect(claim.status).toBe("Submitted");
    expect(claim.accidentDate).toBe("2026-11-20");
    expect(claim.customerId).toBe("customer-demo-001");
    expect(claim.coverageSnapshot.policyNumber).toBe("POL-ACC-1001");
    expect(claim.coverageSnapshot.insurerName).toBe("Harbor Mutual");
    expect(claim.decisions).toEqual([
      expect.objectContaining({
        action: "registered",
        fromStatus: null,
        toStatus: "Submitted",
        actorAccountId: "USR-2001",
      }),
    ]);
    expect(
      result.state.activityEvents.filter((event) => event.entityType === "claim")
    ).toHaveLength(1);
    expect(
      result.state.accidents.find((entry) => entry.id === "accident-demo-001")
        ?.status
    ).toBe(beforeAccident?.status);
  });

  it("rejects non-Reviewed accidents and leaves state unchanged", () => {
    const state = createInsuranceOpsSeed();
    const result = createClaim(state, staff, {
      ...validInput(),
      accidentId: "accident-demo-002",
    });
    expect(result.result.ok).toBe(false);
    expect(result.state).toBe(state);
    expect(result.state.claims).toEqual([]);
  });

  it("rejects submission before the accident date and uses the policy currency", () => {
    const state = createInsuranceOpsSeed();
    expect(
      createClaim(state, staff, {
        ...validInput(),
        submittedAt: "2026-11-01",
      }).result
    ).toEqual({
      ok: false,
      error: "Submission date cannot precede the accident date.",
    });
    const compensated = createClaim(state, staff, {
      ...validInput(),
      requestedCompensation: 100,
    });
    expect(compensated.result.ok).toBe(true);
    expect(compensated.state.claims[0].currency).toBe("ETB");
    const ignoredClientCurrency = createClaim(state, staff, {
      ...validInput(),
      requestedCompensation: 0,
      currency: "USD",
    });
    expect(ignoredClientCurrency.result.ok).toBe(true);
    expect(ignoredClientCurrency.state.claims[0].currency).toBe("ETB");
  });

  it("accepts Expired policies when the term covers the accident date", () => {
    const state = createInsuranceOpsSeed();
    state.policies[0] = { ...state.policies[0], status: "Expired" };
    expect(createClaim(state, staff, validInput()).result.ok).toBe(true);
  });

  it("rejects Cancelled policies and unauthorized callers", () => {
    const state = createInsuranceOpsSeed();
    state.policies[0] = { ...state.policies[0], status: "Cancelled" };
    expect(createClaim(state, staff, validInput()).result.ok).toBe(false);
    expect(createClaim(state, ownerViewer, validInput()).result.ok).toBe(false);
  });

  it("scopes Vehicle Owner visibility to linked customer claims", () => {
    const seeded = createInsuranceOpsSeed();
    const created = createClaim(seeded, staff, validInput());
    const claim = created.state.claims[0];

    expect(canCallerViewClaim(created.state, claim, staff)).toBe(true);
    expect(canCallerViewClaim(created.state, claim, ownerViewer)).toBe(true);
    expect(
      canCallerViewClaim(created.state, claim, {
        accountId: "USR-OTHER",
        name: "Other Owner",
        permissions: ["claim:view"],
      })
    ).toBe(false);
    expect(listVisibleClaims(created.state, ownerViewer)).toHaveLength(1);
    const investigator = {
      accountId: "USR-FRAUD",
      name: "Claims Fraud Investigator",
      permissions: ["claim:view", "investigation:view", "investigation:manage"],
    };
    expect(seesOnlyReferredClaims(investigator.permissions)).toBe(true);
    expect(canCallerViewClaim(created.state, claim, investigator)).toBe(true);
    const referred = {
      ...created.state,
      claims: [{ ...claim, status: "Investigation Pending" as const }],
    };
    expect(canCallerViewClaim(referred, referred.claims[0], investigator)).toBe(true);
    const assigned = {
      ...created.state,
      claims: [{ ...claim, assignedOfficerAccountId: investigator.accountId }],
    };
    expect(canCallerViewClaim(assigned, assigned.claims[0], investigator)).toBe(true);
    expect(isOpenClaimStatus("Submitted")).toBe(true);
    expect(isOpenClaimStatus("Closed")).toBe(false);
    expect(
      findOpenClaimsForTriplet(
        created.state,
        "accident-demo-001",
        "policy-demo-001",
        "vehicle-demo-001"
      )
    ).toHaveLength(1);
  });

  it("evaluates, assigns, reviews, and decides without changing accident status", () => {
    const seeded = createInsuranceOpsSeed();
    const created = createClaim(seeded, staff, validInput());
    const claimId = created.state.claims[0].id;
    const accidentStatus = created.state.accidents.find(
      (entry) => entry.id === "accident-demo-001"
    )?.status;

    const evaluated = recordClaimEvaluation(
      created.state,
      staff,
      claimId,
      "evaluation_under_review",
      "Package complete enough to continue.",
      created.state.claims[0].updatedAt
    );
    expect(evaluated.result.ok).toBe(true);
    expect(evaluated.state.claims[0].status).toBe("Under Review");

    const assigned = assignClaimOfficer(
      evaluated.state,
      staff,
      claimId,
      "USR-2001",
      "Assign to officer.",
      evaluated.state.claims[0].updatedAt,
      ["claim:evaluate"]
    );
    expect(assigned.result.ok).toBe(true);
    expect(assigned.state.claims[0].status).toBe("Under Review");
    expect(assigned.state.claims[0].assignedOfficerAccountId).toBe("USR-2001");

    const reviewed = recordClaimReview(
      assigned.state,
      staff,
      claimId,
      "review_accepted",
      "Ready for decision.",
      assigned.state.claims[0].updatedAt
    );
    expect(reviewed.result.ok).toBe(false);

    const approved = recordClaimDecision(assigned.state, staff, claimId, {
      action: "decision_approved",
      note: "Coverage applies.",
      expectedUpdatedAt: assigned.state.claims[0].updatedAt,
    });
    expect(approved.result.ok).toBe(true);
    expect(approved.state.claims[0].status).toBe("Approved");
    expect(
      approved.state.accidents.find((entry) => entry.id === "accident-demo-001")
        ?.status
    ).toBe(accidentStatus);

    const pending = recordClaimDecision(approved.state, staff, claimId, {
      action: "decision_settlement_pending",
      note: "Send to settlement.",
      expectedUpdatedAt: approved.state.claims[0].updatedAt,
    });
    expect(pending.result.ok).toBe(true);
    expect(pending.state.claims[0].status).toBe("Settlement Pending");
    expect(pending.state.claims[0].decisions[1].approvedAmount).toBeUndefined();
  });

  it("stores a supplied currency on amount decisions and leaves a missing currency missing", () => {
    const seeded = createInsuranceOpsSeed();
    const compensated = createClaim(seeded, staff, {
      ...validInput(),
      requestedCompensation: 100,
    });
    const claim = compensated.state.claims[0];
    expect(claim.coverageSnapshot.currency).toBeUndefined();
    expect(claim.currency).toBe("ETB");

    const approvedWithoutCurrency = recordClaimDecision(
      compensated.state,
      staff,
      claim.id,
      {
        action: "decision_approved",
        note: "Coverage applies.",
        approvedAmount: 1000,
        expectedUpdatedAt: claim.updatedAt,
      }
    );
    expect(approvedWithoutCurrency.result).toEqual({
      ok: false,
      error: "Currency is required when an amount is provided.",
    });

    const approved = recordClaimDecision(compensated.state, staff, claim.id, {
      action: "decision_approved",
      note: "Coverage applies.",
      approvedAmount: 1000,
      currency: claim.currency,
      expectedUpdatedAt: claim.updatedAt,
    });
    expect(approved.result.ok).toBe(true);
    expect(approved.state.claims[0].decisions.at(-1)?.currency).toBe("ETB");
    expect(approved.state.claims[0].currency).toBe("ETB");

    const partialWithoutCurrency = recordClaimDecision(
      compensated.state,
      staff,
      claim.id,
      {
        action: "decision_partially_approved",
        note: "Partial cover.",
        approvedAmount: 500,
        expectedUpdatedAt: claim.updatedAt,
      }
    );
    expect(partialWithoutCurrency.result).toEqual({
      ok: false,
      error: "Currency is required for partial approval.",
    });

    const partial = recordClaimDecision(compensated.state, staff, claim.id, {
      action: "decision_partially_approved",
      note: "Partial cover.",
      approvedAmount: 500,
      currency: claim.currency,
      expectedUpdatedAt: claim.updatedAt,
    });
    expect(partial.result.ok).toBe(true);
    expect(partial.state.claims[0].decisions.at(-1)?.currency).toBe("ETB");

    const uncompensated = createClaim(seeded, staff, validInput());
    expect(uncompensated.state.claims[0].currency).toBeUndefined();
    expect(uncompensated.state.claims[0].coverageSnapshot.currency).toBeUndefined();
  });

  it("rejects fraud concern without a completed investigation for this claim", () => {
    const seeded = createInsuranceOpsSeed();
    const created = createClaim(seeded, staff, validInput());
    const result = recordClaimDecision(created.state, staff, created.state.claims[0].id, {
      action: "decision_rejected",
      note: "Flagged only.",
      reasonCode: "Fraud concern after investigation",
      investigationCompletedForClaim: false,
      expectedUpdatedAt: created.state.claims[0].updatedAt,
    });
    expect(result.result.ok).toBe(false);
    expect(result.state).toBe(created.state);
  });

  it("ignores client-supplied relationships by deriving them from accident and policy", () => {
    const state = createInsuranceOpsSeed();
    const result = createClaim(state, staff, validInput());
    const claim = result.state.claims[0];
    expect(claim.customerId).toBe(
      state.accidents.find((entry) => entry.id === "accident-demo-001")
        ?.reportingCustomerId
    );
    expect(claim.accidentDate).toBe("2026-11-20");
  });

  it("refuses an Involved accident, a vehicle not owned on the accident date, and an open duplicate", () => {
    const seeded = createInsuranceOpsSeed();
    const involved = {
      ...seeded,
      accidents: seeded.accidents.map((accident) =>
        accident.id === "accident-demo-001"
          ? { ...accident, access: "Involved" as const }
          : accident
      ),
    };
    expect(createClaim(involved, staff, validInput()).result).toMatchObject({
      ok: false,
      error: "This accident was reported by another insurer and cannot be used to register a claim.",
    });
    expect(listEligiblePoliciesForClaim(involved, "accident-demo-001")).toEqual([]);

    const ended = {
      ...seeded,
      vehicles: seeded.vehicles.map((vehicle) =>
        vehicle.id === "vehicle-demo-001"
          ? { ...vehicle, ownershipEndDate: "2026-11-01" }
          : vehicle
      ),
    };
    expect(createClaim(ended, staff, validInput()).result.ok).toBe(false);
    expect(listEligiblePoliciesForClaim(ended, "accident-demo-001")).toEqual([]);

    const first = createClaim(seeded, staff, validInput());
    expect(first.result.ok).toBe(true);
    const second = createClaim(first.state, staff, validInput());
    expect(second.result).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^Claim .+ for this accident, policy and vehicle is not closed yet\.$/),
    });
  });

  it("treats a Rejected claim as an open duplicate until it is Closed", () => {
    const seeded = createInsuranceOpsSeed();
    const created = createClaim(seeded, staff, validInput());
    expect(created.result.ok).toBe(true);
    const rejected = recordClaimDecision(
      created.state,
      staff,
      created.state.claims[0].id,
      {
        action: "decision_rejected",
        note: "Coverage does not apply.",
        reasonCode: "Coverage exclusion",
        expectedUpdatedAt: created.state.claims[0].updatedAt,
      }
    );
    expect(rejected.result.ok).toBe(true);
    expect(rejected.state.claims[0].status).toBe("Rejected");
    expect(
      findOpenClaimsForTriplet(
        rejected.state,
        "accident-demo-001",
        "policy-demo-001",
        "vehicle-demo-001"
      )
    ).toHaveLength(1);
    expect(createClaim(rejected.state, staff, validInput()).result).toMatchObject({
      ok: false,
      error: expect.stringMatching(
        /^Claim .+ for this accident, policy and vehicle is not closed yet\.$/
      ),
    });
  });
});
