import { describe, expect, it, vi } from "vitest";
import { EMPTY_CRM, type CrmSnapshot } from "@/app/lib/crm-api";
import {
  BACKUP_KEY,
  STORAGE_KEY,
  hydrateInsuranceOps,
  hydrateInsuranceOpsStorage,
  keepStoredCrm,
  runInsuranceOpsMutation,
  withCrmSnapshot,
} from "./InsuranceOpsContext";

const v1Snapshot = {
  version: 1,
  customers: [
    {
      id: "customer-1",
      firstName: "Maya",
      lastName: "Lin",
      email: "maya@example.com",
      phone: "15552014401",
      address: "18 Cedar Avenue",
      region: "Central",
      city: "Fairview",
      identificationType: "Driver License",
      identificationNumber: "DL-1",
      verificationStatus: "Verified",
      accountStatus: "Active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  vehicles: [
    {
      id: "vehicle-1",
      customerId: "customer-1",
      registrationNumber: "ACC-001",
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
    },
  ],
  policies: [],
  premiums: [],
  documents: [],
  verificationHistory: [],
  activityEvents: [],
  insuranceCompanies: [],
  accidentRefs: [],
  claimRefs: [{ id: "legacy-claim", customerId: "customer-1", summary: "old", date: "2026-01-01", status: "Open" }],
};

const v2Snapshot = {
  ...v1Snapshot,
  version: 2,
  paymentTransactions: [],
};

const v3Snapshot = {
  ...v2Snapshot,
  version: 3,
  accidents: [
    {
      id: "accident-1",
      referenceNumber: "ACC-2026-001",
      accidentDate: "2026-11-20",
      accidentTime: "14:35",
      location: "Cedar Avenue",
      region: "Central",
      city: "Fairview",
      roadDescription: "Intersection",
      accidentType: "Rear-End Collision",
      description: "Stopped at red light when struck from behind.",
      reportingCustomerId: "customer-1",
      driver: { name: "Maya Lin" },
      otherParties: [],
      witnesses: [],
      involvedVehicles: [],
      anotherPartyInvolved: false,
      status: "Reviewed",
      attachments: [],
      createdBy: "USR-2001",
      updatedBy: "USR-2001",
      createdAt: "2026-11-20T15:10:00.000Z",
      updatedAt: "2026-11-21T09:00:00.000Z",
    },
  ],
};

const v4Snapshot = {
  version: 4,
  customers: v3Snapshot.customers,
  vehicles: v3Snapshot.vehicles,
  policies: [],
  premiums: [],
  paymentTransactions: [],
  documents: [],
  verificationHistory: [],
  activityEvents: [],
  insuranceCompanies: [],
  accidents: v3Snapshot.accidents,
  claims: [],
};

const v1ArrayFields = [
  "customers",
  "vehicles",
  "policies",
  "premiums",
  "documents",
  "verificationHistory",
  "activityEvents",
  "insuranceCompanies",
  "accidentRefs",
  "claimRefs",
] as const;

const v2ArrayFields = [...v1ArrayFields, "paymentTransactions"] as const;

const v3ArrayFields = [
  "customers",
  "vehicles",
  "policies",
  "premiums",
  "paymentTransactions",
  "documents",
  "verificationHistory",
  "activityEvents",
  "insuranceCompanies",
  "accidents",
  "claimRefs",
] as const;

const v4ArrayFields = [
  "customers",
  "vehicles",
  "policies",
  "premiums",
  "paymentTransactions",
  "documents",
  "verificationHistory",
  "activityEvents",
  "insuranceCompanies",
  "accidents",
  "claims",
] as const;

function storageWith(raw: string | null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(STORAGE_KEY, raw);

  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => values.set(key, value)),
  };
}

describe("hydrateInsuranceOps", () => {
  it("starts empty when storage is empty so dashboards show no fake data", () => {
    const result = hydrateInsuranceOps(null);

    expect(result.storageStatus).toBe("empty_seeded");
    expect(result.persistAllowed).toBe(true);
    expect(result.state.version).toBe(4);
    expect(result.state.customers).toEqual([]);
    expect(result.state.vehicles).toEqual([]);
    expect(result.state.insuranceCompanies).toEqual([]);
    expect(result.state.accidents).toEqual([]);
    expect(result.state.claims).toEqual([]);
    expect(result.state).not.toHaveProperty("claimRefs");
  });

  it("migrates a populated v3 snapshot to v4 without converting claimRefs", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v3Snapshot));

    expect(result.storageStatus).toBe("migrated_from_v1");
    expect(result.persistAllowed).toBe(true);
    expect(result.state.version).toBe(4);
    expect(result.state.customers).toHaveLength(1);
    expect(result.state.vehicles).toHaveLength(1);
    expect(result.state.accidents).toHaveLength(1);
    expect(result.state.accidents[0].id).toBe("accident-1");
    expect(result.state.claims).toEqual([]);
    expect(result.state).not.toHaveProperty("claimRefs");
  });

  it("migrates v1 to v4 with payment transactions, accidents, and empty claims", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v1Snapshot));

    expect(result.storageStatus).toBe("migrated_from_v1");
    expect(result.persistAllowed).toBe(true);
    expect(result.state.version).toBe(4);
    expect(result.state.paymentTransactions).toEqual([]);
    expect(result.state.accidents).toEqual([]);
    expect(result.state.claims).toEqual([]);
    expect(result.state.customers).toHaveLength(1);
    expect(result.state.vehicles[0].vin).toBeUndefined();
  });

  it("migrates v2 to v4 with accidents collection and empty claims", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v2Snapshot));

    expect(result.storageStatus).toBe("migrated_from_v1");
    expect(result.persistAllowed).toBe(true);
    expect(result.state.version).toBe(4);
    expect(result.state.accidents).toEqual([]);
    expect(result.state.claims).toEqual([]);
    expect(result.state.paymentTransactions).toEqual([]);
  });

  it("loads a v4 snapshot as-is when no policy status normalization is needed", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v4Snapshot));

    expect(result).toEqual({
      state: v4Snapshot,
      storageStatus: "ready",
      persistAllowed: true,
      didNormalizePolicies: false,
    });
  });

  it("normalizes past-end Active policies to Expired on hydrate and persists", () => {
    const snapshot = {
      ...v4Snapshot,
      policies: [
        {
          id: "policy-expired",
          policyNumber: "POL-EXP",
          customerId: "customer-1",
          vehicleId: "vehicle-1",
          insuranceCompanyId: "insurer-1",
          productType: "Comprehensive",
          coverageDetails: "Demo",
          sumInsured: 10000,
          deductible: 500,
          startDate: "2024-01-01",
          endDate: "2024-12-31",
          status: "Active",
          createdAt: "2024-01-01T00:00:00.000Z",
          updatedAt: "2024-01-01T00:00:00.000Z",
        },
      ],
    };
    const storage = storageWith(JSON.stringify(snapshot));

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("ready");
    expect(result.didNormalizePolicies).toBe(true);
    expect(result.state.policies[0].status).toBe("Expired");
    expect(storage.setItem).toHaveBeenCalledWith(
      STORAGE_KEY,
      expect.any(String)
    );
    expect(JSON.parse(storage.values.get(STORAGE_KEY) ?? "{}").policies[0].status).toBe(
      "Expired"
    );
  });

  it.each([
    ...v1ArrayFields.map((field) => [1, field] as const),
    ...v2ArrayFields.map((field) => [2, field] as const),
    ...v3ArrayFields.map((field) => [3, field] as const),
    ...v4ArrayFields.map((field) => [4, field] as const),
  ])("rejects a v%i snapshot whose %s field is not an array", (version, field) => {
    const snapshot =
      version === 1
        ? v1Snapshot
        : version === 2
          ? v2Snapshot
          : version === 3
            ? v3Snapshot
            : v4Snapshot;
    const result = hydrateInsuranceOps(
      JSON.stringify({ ...snapshot, [field]: "invalid" })
    );

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(result.state.version).toBe(4);
    expect(result.state.customers).toEqual([]);
  });

  it("backs up and resets a structurally incomplete v4 snapshot without fake data", () => {
    const raw = JSON.stringify({ version: 4 });
    const storage = storageWith(raw);

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(storage.values.get(BACKUP_KEY)).toBe(raw);
    expect(JSON.parse(storage.values.get(STORAGE_KEY) ?? "{}").customers).toEqual(
      []
    );
  });

  it("blocks persistence for a newer snapshot", () => {
    const storage = storageWith(JSON.stringify({ version: 5, futureData: ["keep"] }));

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("unsupported_newer_version");
    expect(result.persistAllowed).toBe(false);
    expect(result.state.customers).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.values.get(STORAGE_KEY)).toBe(
      JSON.stringify({ version: 5, futureData: ["keep"] })
    );
  });

  it("backs up corrupt JSON and reseeds", () => {
    const raw = "{not valid json";
    const storage = storageWith(raw);

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(result.persistAllowed).toBe(true);
    expect(storage.values.get(BACKUP_KEY)).toBe(raw);
    expect(JSON.parse(storage.values.get(STORAGE_KEY) ?? "{}").version).toBe(4);
  });

  it("blocks reducers and writes while a newer snapshot is present", () => {
    const hydration = hydrateInsuranceOps(
      JSON.stringify({ version: 5, futureData: ["keep"] })
    );
    const reducer = vi.fn();
    const persist = vi.fn();

    const mutation = runInsuranceOpsMutation(hydration, reducer, persist);

    expect(mutation.result).toEqual({
      ok: false,
      error: "Stored data requires a newer application version.",
    });
    expect(mutation.state).toBe(hydration.state);
    expect(reducer).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
  });
});

describe("company API mode", () => {
  const browser = hydrateInsuranceOps(JSON.stringify(v2Snapshot)).state;
  const crm: CrmSnapshot = {
    ...EMPTY_CRM,
    company: { id: "company-a", name: "Abay Insurance" },
    customers: [{ ...browser.customers[0], id: "server-customer" }],
  };

  it("shows the server CRM lists and lists the company once", () => {
    const merged = withCrmSnapshot(
      {
        ...browser,
        insuranceCompanies: [
          { id: "company-a", name: "Old name" },
          { id: "company-b", name: "Other insurer" },
        ],
      },
      crm
    );

    expect(merged.customers.map((customer) => customer.id)).toEqual([
      "server-customer",
    ]);
    expect(merged.vehicles).toEqual([]);
    expect(merged.accidents).toEqual([]);
    expect(merged.insuranceCompanies).toEqual([
      { id: "company-b", name: "Other insurer" },
      { id: "company-a", name: "Abay Insurance" },
    ]);
  });

  it("keeps server CRM records out of browser storage", () => {
    const shown = withCrmSnapshot(browser, crm);
    const persisted = keepStoredCrm({ ...shown, claims: [] }, browser);

    expect(persisted.customers).toBe(browser.customers);
    expect(persisted.vehicles).toBe(browser.vehicles);
    expect(persisted.accidents).toBe(browser.accidents);
    expect(persisted.claims).toEqual([]);
    expect(persisted.insuranceCompanies).toBe(shown.insuranceCompanies);
  });
});
