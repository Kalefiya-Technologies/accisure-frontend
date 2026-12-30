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
  crmApiActions,
  isCrmAction,
  type CrmActionName,
} from "@/app/context/crm-api-actions";
import { BACKEND_SESSION_EVENT } from "@/app/lib/backend-session";
import {
  EMPTY_CRM,
  fetchCrmSnapshot,
  pickCrmSlice,
  type CrmSnapshot,
} from "@/app/lib/crm-api";
import {
  activatePolicy,
  addAccidentAttachment,
  addClaimAttachment,
  addCustomerDocument,
  appealRejectedClaim,
  assignClaimOfficer,
  cancelPolicy,
  cancelPremium,
  createAccident,
  createClaim,
  createCustomer,
  createPolicy,
  createPremium,
  createVehicle,
  decideCustomerVerification,
  deleteCustomer,
  linkPortalAccount,
  recordClaimDecision,
  recordClaimEvaluation,
  recordClaimReview,
  recordPremiumPayment,
  renewPolicy,
  setAccidentStatus,
  setCustomerAccountStatus,
  setVehicleStatus,
  setVehicleVerificationStatus,
  submitCustomerForReview,
  submitPolicyForReview,
  syncInsuranceCompanies,
  transferVehicle,
  unlinkPortalAccount,
  updateAccident,
  updateCustomer,
  updatePolicy,
  updateVehicle,
  normalizePoliciesOnRead,
  todayDateOnly,
  waivePremium,
} from "@/app/lib/insurance-ops-core";
import type { OpsMutation } from "@/app/lib/insurance-ops-core";
import type {
  InsuranceOpsState,
  OpsActionResult,
  StorageStatus,
} from "@/app/lib/insurance-ops-types";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";

/** Bumped so browsers drop previously seeded demo dashboard records. */
export const STORAGE_KEY = "accisure.insuranceOps.v5";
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
}

function migrateAccidentRefsToAccidents(
  refs: unknown
): InsuranceOpsState["accidents"] {
  if (!Array.isArray(refs)) return [];
  return refs.map((entry, index) => {
    const ref = entry as {
      id?: string;
      customerId?: string;
      summary?: string;
      date?: string;
      status?: string;
    };
    const id = ref.id?.trim() || `accident-migrated-${index + 1}`;
    const status =
      ref.status === "Under Review" ||
      ref.status === "Additional Information Required" ||
      ref.status === "Reviewed" ||
      ref.status === "Closed" ||
      ref.status === "Submitted"
        ? ref.status
        : "Submitted";
    return {
      id,
      referenceNumber: id,
      accidentDate: ref.date || "2026-01-01",
      accidentTime: "00:00",
      location: "Not recorded",
      region: "",
      city: "",
      roadDescription: "",
      accidentType: "Other" as const,
      description: ref.summary || "Migrated accident reference",
      reportingCustomerId: ref.customerId || "",
      driver: { name: "Not recorded" },
      otherParties: [],
      witnesses: [],
      involvedVehicles: [],
      anotherPartyInvolved: false,
      status,
      attachments: [],
      createdBy: "system",
      updatedBy: "system",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
  });
}

function toV4State(
  snapshot: Record<string, unknown>,
  paymentTransactions: unknown[] = []
): InsuranceOpsState {
  const {
    accidentRefs: _accidentRefs,
    claimRefs: _claimRefs,
    ...rest
  } = snapshot;
  return {
    ...(rest as unknown as Omit<
      InsuranceOpsState,
      "version" | "accidents" | "claims" | "paymentTransactions"
    >),
    version: 4,
    paymentTransactions: Array.isArray(snapshot.paymentTransactions)
      ? (snapshot.paymentTransactions as InsuranceOpsState["paymentTransactions"])
      : (paymentTransactions as InsuranceOpsState["paymentTransactions"]),
    accidents: Array.isArray(snapshot.accidents)
      ? (snapshot.accidents as InsuranceOpsState["accidents"])
      : migrateAccidentRefsToAccidents(snapshot.accidentRefs),
    claims: Array.isArray(snapshot.claims)
      ? (snapshot.claims as InsuranceOpsState["claims"])
      : [],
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

const V3_ARRAY_FIELDS = [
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

const V4_ARRAY_FIELDS = [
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

function hasRequiredArrays(
  snapshot: Record<string, unknown>,
  fields: readonly string[]
): boolean {
  return fields.every((field) => Array.isArray(snapshot[field]));
}

export function hydrateInsuranceOps(raw: string | null): HydrationResult {
  if (raw === null) {
    return withNormalizedPolicies(createEmptyState(), "empty_seeded", true);
  }

  try {
    const saved: unknown = JSON.parse(raw);
    if (!isSnapshot(saved)) throw new Error("Invalid InsuranceOps snapshot");

    if (saved.version > 4) {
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
        toV4State(saved, []),
        "migrated_from_v1",
        true
      );
    }

    if (saved.version === 2) {
      if (!hasRequiredArrays(saved, V2_ARRAY_FIELDS)) {
        throw new Error("Invalid v2 InsuranceOps snapshot");
      }
      return withNormalizedPolicies(toV4State(saved), "migrated_from_v1", true);
    }

    if (saved.version === 3) {
      if (!hasRequiredArrays(saved, V3_ARRAY_FIELDS)) {
        throw new Error("Invalid v3 InsuranceOps snapshot");
      }
      return withNormalizedPolicies(toV4State(saved), "migrated_from_v1", true);
    }

    if (saved.version === 4) {
      if (!hasRequiredArrays(saved, V4_ARRAY_FIELDS)) {
        throw new Error("Invalid v4 InsuranceOps snapshot");
      }
      return withNormalizedPolicies(
        saved as unknown as InsuranceOpsState,
        "ready",
        true
      );
    }

    throw new Error("Unsupported InsuranceOps snapshot");
  } catch {
    return withNormalizedPolicies(createEmptyState(), "corrupt_reseeded", true);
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
  submitPolicyForReview,
  syncInsuranceCompanies,
  activatePolicy,
  renewPolicy,
  cancelPolicy,
  createPremium,
  recordPremiumPayment,
  waivePremium,
  cancelPremium,
  createAccident,
  updateAccident,
  setAccidentStatus,
  addAccidentAttachment,
  addClaimAttachment,
  createClaim,
  recordClaimEvaluation,
  assignClaimOfficer,
  recordClaimReview,
  recordClaimDecision,
  appealRejectedClaim,
};

type MutationName = keyof typeof mutationReducers;

type DropState<Arguments extends readonly unknown[]> =
  Arguments extends readonly [unknown, ...infer Rest] ? Rest : never;

type ActionResult<Name extends MutationName> = Name extends CrmActionName
  ? Promise<OpsActionResult>
  : OpsActionResult;

export type InsuranceOpsActions = {
  [Name in MutationName]: (
    ...args: DropState<Parameters<(typeof mutationReducers)[Name]>>
  ) => ActionResult<Name>;
};

export type InsuranceOpsContextValue = InsuranceOpsActions & {
  state: InsuranceOpsState;
  storageStatus: StorageStatus;
  isHydrated: boolean;
  /** CRM records come from the Nest API instead of browser storage. */
  apiMode: boolean;
  loadError: string | null;
  retryHydrate: () => void;
};

/** Server CRM lists replace the browser ones; the company joins the insurer list. */
export function withCrmSnapshot(
  state: InsuranceOpsState,
  crm: CrmSnapshot
): InsuranceOpsState {
  return {
    ...state,
    ...pickCrmSlice(crm),
    insuranceCompanies: [
      ...state.insuranceCompanies.filter(
        (company) => company.id !== crm.company.id
      ),
      crm.company,
    ],
  };
}

/** Browser storage keeps its own CRM lists; server records are never written to it. */
export function keepStoredCrm(
  next: InsuranceOpsState,
  stored: InsuranceOpsState
): InsuranceOpsState {
  return { ...next, ...pickCrmSlice(stored) };
}

const initialSnapshot = (): StoreSnapshot => ({
  state: createEmptyState(),
  storageStatus: "ready",
  persistAllowed: true,
  isHydrated: false,
  didNormalizePolicies: false,
});

const InsuranceOpsContext = createContext<InsuranceOpsContextValue | null>(
  null
);

/** Counts storage reloads so a snapshot answer that arrives after a newer load is dropped. */
let loadSequence = 0;

export function InsuranceOpsProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const apiMode = useCompanyApiSession();
  const [snapshot, setSnapshot] = useState<StoreSnapshot>(initialSnapshot);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [crm, setCrm] = useState<CrmSnapshot | null>(null);
  const didHydrate = useRef(false);
  const didToastCorruptReset = useRef(false);

  const pullCrm = useCallback(async () => {
    const seq = loadSequence;
    try {
      const crm = await fetchCrmSnapshot();
      if (seq !== loadSequence) return;
      setCrm(crm);
      setLoadError(null);
      setSnapshot((current) => ({
        ...current,
        state: withCrmSnapshot(current.state, crm),
        isHydrated: true,
      }));
    } catch (error) {
      if (seq !== loadSequence) return;
      setLoadError(nestErrorMessage(error));
      setSnapshot((current) => ({ ...current, isHydrated: true }));
    }
  }, []);

  const hydrateFromStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    loadSequence += 1;
    setCrm(null);
    const hydration = hydrateInsuranceOpsStorage(window.localStorage);
    if (!isCompanyApiSession()) {
      setLoadError(null);
      setSnapshot({ ...hydration, isHydrated: true });
      return;
    }
    setSnapshot({
      ...hydration,
      state: { ...hydration.state, ...EMPTY_CRM },
      isHydrated: false,
    });
    void pullCrm();
  }, [pullCrm]);

  useEffect(() => {
    if (!didHydrate.current) {
      didHydrate.current = true;
      hydrateFromStorage();
    }
    window.addEventListener(BACKEND_SESSION_EVENT, hydrateFromStorage);
    return () =>
      window.removeEventListener(BACKEND_SESSION_EVENT, hydrateFromStorage);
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
        "Stored insurance operations data was invalid. A backup was saved and the workspace was reset to empty.",
    });
  }, [showToast, snapshot.storageStatus]);

  useEffect(() => {
    if (!loadError) return;
    showToast({
      type: "error",
      title: "Company records unavailable",
      message: loadError,
    });
  }, [loadError, showToast]);

  const runLocal = useCallback(
    (name: MutationName, args: unknown[]): OpsActionResult => {
      if (!snapshot.isHydrated) {
        return { ok: false, error: "Insurance operations are still loading." };
      }
      if (
        snapshot.storageStatus === "unsupported_newer_version" ||
        !snapshot.persistAllowed
      ) {
        return { ok: false, error: NEWER_VERSION_ERROR };
      }
      if (!crm && isCompanyApiSession()) {
        return { ok: false, error: "Company records are not loaded yet." };
      }

      const reducer = mutationReducers[name] as unknown as (
        state: InsuranceOpsState,
        ...parameters: unknown[]
      ) => OpsMutation;
      const stored = hydrateInsuranceOpsStorage(window.localStorage);
      const current = crm
        ? { ...stored, state: withCrmSnapshot(stored.state, crm) }
        : stored;
      const mutation = runInsuranceOpsMutation(
        current,
        (state) => reducer(state, ...args),
        (state) =>
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(crm ? keepStoredCrm(state, stored.state) : state)
          )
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
    [crm, snapshot.isHydrated, snapshot.persistAllowed, snapshot.storageStatus]
  );

  const runCrm = useCallback(
    async (name: CrmActionName, args: unknown[]): Promise<OpsActionResult> => {
      const action = crmApiActions[name] as unknown as (
        ...parameters: unknown[]
      ) => Promise<OpsActionResult>;
      const result = await action(...args.slice(1));
      if (result.ok) await pullCrm();
      return result;
    },
    [pullCrm]
  );

  const dispatch = useCallback(
    (name: MutationName, args: unknown[]) => {
      if (!isCrmAction(name)) return runLocal(name, args);
      return isCompanyApiSession()
        ? runCrm(name, args)
        : Promise.resolve(runLocal(name, args));
    },
    [runCrm, runLocal]
  );

  const actions = useMemo(() => {
    return Object.fromEntries(
      (Object.keys(mutationReducers) as MutationName[]).map((name) => [
        name,
        (...args: unknown[]) => dispatch(name, args),
      ])
    ) as unknown as InsuranceOpsActions;
  }, [dispatch]);

  const value = useMemo<InsuranceOpsContextValue>(
    () => ({
      ...actions,
      state: snapshot.state,
      storageStatus: snapshot.storageStatus,
      isHydrated: snapshot.isHydrated,
      apiMode,
      loadError,
      retryHydrate: hydrateFromStorage,
    }),
    [actions, apiMode, hydrateFromStorage, loadError, snapshot]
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
