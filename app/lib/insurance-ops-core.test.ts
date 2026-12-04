import { describe, expect, it } from "vitest";
import {
  activatePolicy,
  actorHasPermission,
  addCustomerDocument,
  addCalendarMonths,
  cancelPolicy,
  cancelPremium,
  createCustomer,
  createPolicy,
  createPremium,
  createVehicle,
  customerHasBlockingRelations,
  decideCustomerVerification,
  deleteCustomer,
  derivePolicyStatus,
  derivePremiumStatus,
  findCustomerDuplicates,
  getPremiumAmountPaid,
  getPremiumBalanceRemaining,
  hasActiveOwnerConflict,
  hasOverlappingActivePolicy,
  isActiveOwnership,
  isPolicyEffective,
  linkPortalAccount,
  normalizePoliciesOnRead,
  normalizeVin,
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
