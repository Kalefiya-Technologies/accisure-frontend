"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useToast } from "@/app/components/ui";
import {
  activatePolicy,
  addCustomerDocument,
  cancelPolicy,
  cancelPremium,
  createCustomer,
  createPolicy,
  createPremium,
  createVehicle,
  decideCustomerVerification,
  deleteCustomer,
  linkPortalAccount,
  recordPremiumPayment,
  setCustomerAccountStatus,
  setVehicleStatus,
  setVehicleVerificationStatus,
  submitCustomerForReview,
  transferVehicle,
  unlinkPortalAccount,
  updateCustomer,
  updatePolicy,
  updateVehicle,
  normalizePoliciesOnRead,
  todayDateOnly,
  waivePremium,
} from "@/app/lib/insurance-ops-core";
import type { OpsMutation } from "@/app/lib/insurance-ops-core";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import type {
  InsuranceOpsState,
  OpsActionResult,
  StorageStatus,
} from "@/app/lib/insurance-ops-types";

export const STORAGE_KEY = "accisure.insuranceOps.v2";
export const BACKUP_KEY = "accisure.insuranceOps.backup";

export interface HydrationResult {
  state: InsuranceOpsState;
  storageStatus: StorageStatus;
  persistAllowed: boolean;
  /** True when Active→Expired (or other derived) status was written into state on read. */
  didNormalizePolicies: boolean;
}

function withNormalizedPolicies(
  state: InsuranceOpsState,
  storageStatus: StorageStatus,
  persistAllowed: boolean
): HydrationResult {
  const normalized = normalizePoliciesOnRead(state, todayDateOnly());
  return {
    state: normalized,
    storageStatus,
    persistAllowed,
    didNormalizePolicies: normalized !== state,
  };
}

interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface StoreSnapshot extends HydrationResult {
  isHydrated: boolean;
}

const NEWER_VERSION_ERROR =
  "Stored data requires a newer application version.";

function createEmptyState(): InsuranceOpsState {
  return {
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
}

function isSnapshot(value: unknown): value is Record<string, unknown> & {
  version: number;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { version?: unknown }).version === "number" &&
    Number.isInteger((value as { version: number }).version)
  );
}

const V1_ARRAY_FIELDS = [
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

const V2_ARRAY_FIELDS = [...V1_ARRAY_FIELDS, "paymentTransactions"] as const;

function hasRequiredArrays(
  snapshot: Record<string, unknown>,
  fields: readonly string[]
): boolean {
  return fields.every((field) => Array.isArray(snapshot[field]));
}

export function hydrateInsuranceOps(raw: string | null): HydrationResult {
  if (raw === null) {
    return withNormalizedPolicies(
      createInsuranceOpsSeed(),
      "empty_seeded",
      true
    );
  }

  try {
    const saved: unknown = JSON.parse(raw);
    if (!isSnapshot(saved)) throw new Error("Invalid InsuranceOps snapshot");

    if (saved.version > 2) {
      return {
        state: createEmptyState(),
        storageStatus: "unsupported_newer_version",
        persistAllowed: false,
        didNormalizePolicies: false,
      };
    }

    if (saved.version === 1) {
      if (!hasRequiredArrays(saved, V1_ARRAY_FIELDS)) {
        throw new Error("Invalid v1 InsuranceOps snapshot");
      }
      return withNormalizedPolicies(
        {
          ...saved,
          version: 2,
          paymentTransactions: [],
        } as unknown as InsuranceOpsState,
        "migrated_from_v1",
        true
      );
    }

    if (saved.version === 2) {
      if (!hasRequiredArrays(saved, V2_ARRAY_FIELDS)) {
        throw new Error("Invalid v2 InsuranceOps snapshot");
      }
      return withNormalizedPolicies(
        saved as unknown as InsuranceOpsState,
        "ready",
        true
      );
    }

    throw new Error("Unsupported InsuranceOps snapshot");
  } catch {
    return withNormalizedPolicies(
      createInsuranceOpsSeed(),
      "corrupt_reseeded",
      true
    );
  }
}

export function hydrateInsuranceOpsStorage(
  storage: StorageAdapter
): HydrationResult {
  const raw = storage.getItem(STORAGE_KEY);
  const hydration = hydrateInsuranceOps(raw);

  if (hydration.storageStatus === "corrupt_reseeded" && raw !== null) {
    storage.setItem(BACKUP_KEY, raw);
  }
  if (
    hydration.persistAllowed &&
    (hydration.storageStatus !== "ready" || hydration.didNormalizePolicies)
  ) {
    storage.setItem(STORAGE_KEY, JSON.stringify(hydration.state));
  }

  return hydration;
}

export function runInsuranceOpsMutation(
  hydration: HydrationResult,
  reducer: (state: InsuranceOpsState) => OpsMutation,
  persist: (state: InsuranceOpsState) => void
): OpsMutation {
  if (
    hydration.storageStatus === "unsupported_newer_version" ||
    !hydration.persistAllowed
  ) {
    return {
      state: hydration.state,
      result: { ok: false, error: NEWER_VERSION_ERROR },
    };
  }

  const mutation = reducer(hydration.state);
  if (mutation.result.ok) persist(mutation.state);
  return mutation;
}

const mutationReducers = {
  createCustomer,
  updateCustomer,
  setCustomerAccountStatus,
  submitCustomerForReview,
  decideCustomerVerification,
  linkPortalAccount,
  unlinkPortalAccount,
  addCustomerDocument,
  deleteCustomer,
  createVehicle,
  updateVehicle,
  setVehicleStatus,
  setVehicleVerificationStatus,
  transferVehicle,
  createPolicy,
  updatePolicy,
  activatePolicy,
  cancelPolicy,
  createPremium,
  recordPremiumPayment,
  waivePremium,
  cancelPremium,
};

type DropState<Arguments extends readonly unknown[]> =
  Arguments extends readonly [unknown, ...infer Rest] ? Rest : never;

export type InsuranceOpsActions = {
  [Name in keyof typeof mutationReducers]: (
    ...args: DropState<Parameters<(typeof mutationReducers)[Name]>>
  ) => OpsActionResult;
};

export type InsuranceOpsContextValue = InsuranceOpsActions & {
  state: InsuranceOpsState;
  storageStatus: StorageStatus;
  isHydrated: boolean;
  retryHydrate: () => void;
};

const initialSnapshot = (): StoreSnapshot => ({
  state: createInsuranceOpsSeed(),
  storageStatus: "ready",
  persistAllowed: true,
  isHydrated: false,
  didNormalizePolicies: false,
});

const InsuranceOpsContext = createContext<InsuranceOpsContextValue | null>(
  null
);

export function InsuranceOpsProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState<StoreSnapshot>(initialSnapshot);
  const didHydrate = useRef(false);
  const didToastCorruptReset = useRef(false);

  const hydrateFromStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    const hydration = hydrateInsuranceOpsStorage(window.localStorage);
    const next = { ...hydration, isHydrated: true };
    setSnapshot(next);
  }, []);

  useEffect(() => {
    if (didHydrate.current) return;
    didHydrate.current = true;
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  useEffect(() => {
    if (
      snapshot.storageStatus !== "corrupt_reseeded" ||
      didToastCorruptReset.current
    ) {
      return;
    }

    didToastCorruptReset.current = true;
    showToast({
      type: "warning",
      title: "Local data reset",
      message:
        "Stored insurance operations data was invalid. A backup was saved and demo data was restored.",
    });
  }, [showToast, snapshot.storageStatus]);

  const execute = useCallback(
    (name: keyof typeof mutationReducers, args: unknown[]): OpsActionResult => {
      if (!snapshot.isHydrated) {
        return { ok: false, error: "Insurance operations are still loading." };
      }
      if (
        snapshot.storageStatus === "unsupported_newer_version" ||
        !snapshot.persistAllowed
      ) {
        return { ok: false, error: NEWER_VERSION_ERROR };
      }

      const reducer = mutationReducers[name] as unknown as (
        state: InsuranceOpsState,
        ...parameters: unknown[]
      ) => OpsMutation;
      const current = hydrateInsuranceOpsStorage(window.localStorage);
      const mutation = runInsuranceOpsMutation(
        current,
        (state) => reducer(state, ...args),
        (state) => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      );

      if (
        mutation.result.ok ||
        current.storageStatus === "unsupported_newer_version"
      ) {
        setSnapshot({
          ...current,
          state: mutation.state,
          isHydrated: true,
        });
      }
      return mutation.result;
    },
    [snapshot.isHydrated, snapshot.persistAllowed, snapshot.storageStatus]
  );

  const actions = useMemo(() => {
    return Object.fromEntries(
      (Object.keys(mutationReducers) as Array<keyof typeof mutationReducers>).map(
        (name) => [name, (...args: unknown[]) => execute(name, args)]
      )
    ) as InsuranceOpsActions;
  }, [execute]);

  const value = useMemo<InsuranceOpsContextValue>(
    () => ({
      ...actions,
      state: snapshot.state,
      storageStatus: snapshot.storageStatus,
      isHydrated: snapshot.isHydrated,
      retryHydrate: hydrateFromStorage,
    }),
    [actions, hydrateFromStorage, snapshot]
  );

  return (
    <InsuranceOpsContext.Provider value={value}>
      {children}
    </InsuranceOpsContext.Provider>
  );
}

export function useInsuranceOps(): InsuranceOpsContextValue {
  const context = useContext(InsuranceOpsContext);
  if (!context) {
    throw new Error("useInsuranceOps must be used inside InsuranceOpsProvider");
  }
  return context;
}
