"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  acceptInvitation,
  createInvitation,
  decideInsurerApplication,
  findInvitationByRawToken,
  recordLicenceVerification,
  requestAdditionalDocuments,
  resendInvitation,
  revokeInvitation,
  startApplicationReview,
  submitAdditionalDocuments,
  submitInsurerApplication,
  sweepExpiredInvitations,
  updateDocumentVerification,
  type CreateInvitationInput,
  type RecordLicenceVerificationInput,
  type SubmitApplicationInput,
} from "@/app/lib/platform-onboarding-core";
import type {
  ApplicationDocumentType,
  DocumentVerificationStatus,
  InsurerApplication,
  Invitation,
  PlatformActionResult,
  PlatformActor,
  PlatformOnboardingState,
} from "@/app/lib/platform-onboarding-types";
import type { UserRole } from "@/app/lib/auth-types";
import { upsertApprovedCompanyWorkspace } from "@/app/lib/platform-workspace";

const STORAGE_KEY = "accisure.platformOnboarding.v2";

const listeners = new Set<() => void>();
let cached: { raw: string; state: PlatformOnboardingState } | undefined;
const EMPTY_ONBOARDING: PlatformOnboardingState = {
  version: 1,
  applications: [],
  documents: [],
  licenceVerifications: [],
  reviewHistory: [],
  invitations: [],
  invitationEvents: [],
};

const emptySubscription = () => () => {};
const initialSnapshot = () => EMPTY_ONBOARDING;

function readStore(): PlatformOnboardingState {
  if (typeof window === "undefined") return EMPTY_ONBOARDING;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return EMPTY_ONBOARDING;
    if (cached?.raw === raw) return cached.state;
    const parsed = JSON.parse(raw) as Partial<PlatformOnboardingState>;
    if (parsed.version !== 1 || !Array.isArray(parsed.applications) || !Array.isArray(parsed.invitations)) {
      return EMPTY_ONBOARDING;
    }
    const state: PlatformOnboardingState = {
      ...(parsed as PlatformOnboardingState),
      documents: Array.isArray(parsed.documents)
        ? parsed.documents.map((doc) => ({
            ...doc,
            verificationStatus: doc.verificationStatus ?? "Pending Review",
          }))
        : [],
    };
    cached = { raw, state };
    return state;
  } catch {
    return EMPTY_ONBOARDING;
  }
}

function writeStore(next: PlatformOnboardingState) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(next);
  cached = { raw, state: next };
  window.localStorage.setItem(STORAGE_KEY, raw);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export interface PlatformOnboardingContextValue {
  state: PlatformOnboardingState;
  isHydrated: boolean;
  submitApplication: (
    input: SubmitApplicationInput
  ) => PlatformActionResult<{ application: InsurerApplication }>;
  startReview: (
    actor: PlatformActor | null,
    applicationId: string
  ) => PlatformActionResult<null>;
  requestMoreDocuments: (
    actor: PlatformActor | null,
    applicationId: string,
    reason: string,
    requestedDocTypes: ApplicationDocumentType[]
  ) => PlatformActionResult<null>;
  uploadAdditionalDocuments: (
    applicationId: string,
    docs: SubmitApplicationInput["documents"],
    note: string
  ) => PlatformActionResult<null>;
  verifyLicenceManually: (
    actor: PlatformActor | null,
    applicationId: string,
    input: RecordLicenceVerificationInput
  ) => PlatformActionResult<null>;
  decideApplication: (
    actor: PlatformActor | null,
    applicationId: string,
    decision: "Approved" | "Rejected",
    reason: string,
    initialInviteRole?: UserRole
  ) => PlatformActionResult<{ application: InsurerApplication; invitation?: Invitation }>;
  setDocumentVerification: (
    actor: PlatformActor | null,
    documentId: string,
    verificationStatus: DocumentVerificationStatus,
    reviewerFeedback: string
  ) => PlatformActionResult<null>;
  issueInvitation: (
    actor: PlatformActor | null,
    input: CreateInvitationInput
  ) => PlatformActionResult<{ invitation: Invitation; rawToken: string }>;
  resendInvite: (
    actor: PlatformActor | null,
    invitationId: string,
    ttlHours?: number
  ) => PlatformActionResult<{ invitation: Invitation; rawToken: string }>;
  revokeInvite: (
    actor: PlatformActor | null,
    invitationId: string,
    reason: string
  ) => PlatformActionResult<null>;
  acceptInvite: (
    rawToken: string,
    acceptedUserId: string,
    acceptedUserName: string
  ) => PlatformActionResult<{ invitation: Invitation }>;
  lookupInvitationByToken: (rawToken: string) => Invitation | undefined;
  runExpirySweep: () => number;
}

const PlatformOnboardingContext = createContext<PlatformOnboardingContextValue | null>(null);

export function PlatformOnboardingProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readStore, initialSnapshot);
  const isHydrated = useSyncExternalStore(emptySubscription, () => true, () => false);

  useEffect(() => {
    if (!isHydrated) return;
    const current = readStore();
    const swept = sweepExpiredInvitations(current, new Date().toISOString());
    if (swept.expiredCount > 0) {
      writeStore(swept.state);
    }
  }, [isHydrated]);

  const value = useMemo<PlatformOnboardingContextValue>(() => ({
    state,
    isHydrated,
    submitApplication(input) {
      const res = submitInsurerApplication(readStore(), input, new Date().toISOString());
      if (!res.ok) return res;
      writeStore(res.data.state);
      return { ok: true, data: { application: res.data.application }, info: res.info };
    },
    startReview(actor, applicationId) {
      const res = startApplicationReview(readStore(), actor, applicationId, new Date().toISOString());
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    requestMoreDocuments(actor, applicationId, reason, requestedDocTypes) {
      const res = requestAdditionalDocuments(
        readStore(),
        actor,
        applicationId,
        reason,
        requestedDocTypes,
        new Date().toISOString()
      );
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    uploadAdditionalDocuments(applicationId, docs, note) {
      const res = submitAdditionalDocuments(
        readStore(),
        applicationId,
        docs,
        note,
        new Date().toISOString()
      );
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    verifyLicenceManually(actor, applicationId, input) {
      const res = recordLicenceVerification(
        readStore(),
        actor,
        applicationId,
        input,
        new Date().toISOString()
      );
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    decideApplication(actor, applicationId, decision, reason, initialInviteRole) {
      const nowIso = new Date().toISOString();
      const res = decideInsurerApplication(
        readStore(),
        actor,
        applicationId,
        decision,
        reason,
        nowIso,
        initialInviteRole
      );
      if (!res.ok) return res;
      writeStore(res.data.state);
      const approved = res.data.application;
      if (
        decision === "Approved" &&
        approved.approvedInsurerId &&
        approved.status === "Approved"
      ) {
        upsertApprovedCompanyWorkspace({
          id: approved.approvedInsurerId,
          name: approved.companyName,
          applicationId: approved.id,
          administratorName: approved.contactPersonName,
          nowIso,
          licenseVerification: "Verified",
        });
      }
      return {
        ok: true,
        data: { application: res.data.application, invitation: res.data.invitation },
        info: res.info,
      };
    },
    setDocumentVerification(actor, documentId, verificationStatus, reviewerFeedback) {
      const res = updateDocumentVerification(
        readStore(),
        actor,
        documentId,
        verificationStatus,
        reviewerFeedback,
        new Date().toISOString()
      );
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    issueInvitation(actor, input) {
      const res = createInvitation(readStore(), actor, input, new Date().toISOString());
      if (!res.ok) return res;
      writeStore(res.data.state);
      return {
        ok: true,
        data: { invitation: res.data.invitation, rawToken: res.data.rawToken },
        info: res.info,
      };
    },
    resendInvite(actor, invitationId, ttlHours) {
      const res = resendInvitation(
        readStore(),
        actor,
        invitationId,
        new Date().toISOString(),
        ttlHours
      );
      if (!res.ok) return res;
      writeStore(res.data.state);
      return {
        ok: true,
        data: { invitation: res.data.invitation, rawToken: res.data.rawToken },
        info: res.info,
      };
    },
    revokeInvite(actor, invitationId, reason) {
      const res = revokeInvitation(readStore(), actor, invitationId, reason, new Date().toISOString());
      if (!res.ok) return res;
      writeStore(res.data);
      return { ok: true, data: null, info: res.info };
    },
    acceptInvite(rawToken, acceptedUserId, acceptedUserName) {
      const nowIso = new Date().toISOString();
      const swept = sweepExpiredInvitations(readStore(), nowIso);
      if (swept.expiredCount > 0) {
        writeStore(swept.state);
      }
      const res = acceptInvitation(
        swept.state,
        rawToken,
        acceptedUserId,
        acceptedUserName,
        nowIso
      );
      if (!res.ok) return res;
      writeStore(res.data.state);
      return { ok: true, data: { invitation: res.data.invitation }, info: res.info };
    },
    lookupInvitationByToken(rawToken) {
      return findInvitationByRawToken(state, rawToken);
    },
    runExpirySweep() {
      const swept = sweepExpiredInvitations(readStore(), new Date().toISOString());
      if (swept.expiredCount > 0) {
        writeStore(swept.state);
      }
      return swept.expiredCount;
    },
  }), [state, isHydrated]);

  return (
    <PlatformOnboardingContext.Provider value={value}>
      {children}
    </PlatformOnboardingContext.Provider>
  );
}

export function usePlatformOnboarding() {
  const context = useContext(PlatformOnboardingContext);
  if (!context) {
    throw new Error("usePlatformOnboarding must be used inside PlatformOnboardingProvider");
  }
  return context;
}
