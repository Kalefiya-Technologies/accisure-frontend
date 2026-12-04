import { describe, expect, it, vi } from "vitest";
import {
  BACKUP_KEY,
  STORAGE_KEY,
  hydrateInsuranceOps,
  hydrateInsuranceOpsStorage,
  runInsuranceOpsMutation,
} from "./InsuranceOpsContext";

const v1Snapshot = {
  version: 1,
  customers: [],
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
  claimRefs: [],
};

const v2Snapshot = {
  ...v1Snapshot,
  version: 2,
  paymentTransactions: [],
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
  it("seeds demo data when storage is empty", () => {
    const result = hydrateInsuranceOps(null);

    expect(result.storageStatus).toBe("empty_seeded");
    expect(result.persistAllowed).toBe(true);
    expect(result.state.version).toBe(2);
    expect(result.state.customers.length).toBeGreaterThan(0);
    expect(result.state.vehicles.length).toBeGreaterThan(0);
    expect(result.state.insuranceCompanies.length).toBeGreaterThan(0);
    expect(result.state.claimRefs).toHaveLength(1);
  });

  it("migrates v1 to v2 with payment transactions", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v1Snapshot));

    expect(result.storageStatus).toBe("migrated_from_v1");
    expect(result.persistAllowed).toBe(true);
    expect(result.state).toMatchObject({
      ...v1Snapshot,
      version: 2,
      paymentTransactions: [],
    });
    expect(result.state.vehicles[0].vin).toBeUndefined();
  });

  it("loads a v2 snapshot as-is when no policy status normalization is needed", () => {
    const result = hydrateInsuranceOps(JSON.stringify(v2Snapshot));

    expect(result).toEqual({
      state: v2Snapshot,
      storageStatus: "ready",
      persistAllowed: true,
      didNormalizePolicies: false,
    });
  });

  it("normalizes past-end Active policies to Expired on hydrate and persists", () => {
    const snapshot = {
      ...v2Snapshot,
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
  ])("rejects a v%i snapshot whose %s field is not an array", (version, field) => {
    const snapshot = version === 1 ? v1Snapshot : v2Snapshot;
    const result = hydrateInsuranceOps(
      JSON.stringify({ ...snapshot, [field]: "invalid" })
    );

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(result.state.version).toBe(2);
    expect(result.state.customers.length).toBeGreaterThan(0);
  });

  it("backs up and reseeds a structurally incomplete v2 snapshot", () => {
    const raw = JSON.stringify({ version: 2 });
    const storage = storageWith(raw);

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(storage.values.get(BACKUP_KEY)).toBe(raw);
    expect(JSON.parse(storage.values.get(STORAGE_KEY) ?? "{}").customers.length)
      .toBeGreaterThan(0);
  });

  it("blocks persistence for a newer snapshot", () => {
    const storage = storageWith(JSON.stringify({ version: 3, futureData: ["keep"] }));

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("unsupported_newer_version");
    expect(result.persistAllowed).toBe(false);
    expect(result.state.customers).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.values.get(STORAGE_KEY)).toBe(
      JSON.stringify({ version: 3, futureData: ["keep"] })
    );
  });

  it("backs up corrupt JSON and reseeds", () => {
    const raw = "{not valid json";
    const storage = storageWith(raw);

    const result = hydrateInsuranceOpsStorage(storage);

    expect(result.storageStatus).toBe("corrupt_reseeded");
    expect(result.persistAllowed).toBe(true);
    expect(storage.values.get(BACKUP_KEY)).toBe(raw);
    expect(JSON.parse(storage.values.get(STORAGE_KEY) ?? "{}").version).toBe(2);
  });

  it("blocks reducers and writes while a newer snapshot is present", () => {
    const hydration = hydrateInsuranceOps(
      JSON.stringify({ version: 3, futureData: ["keep"] })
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
