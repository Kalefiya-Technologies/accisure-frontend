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
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import {
  mergeApplicationBundles,
  nestApplicationStatus,
  nestDecideApplication,
  nestGetApplication,
  nestInviteApprovedApplication,
  nestListApplications,
  nestRecordLicenceCheck,
  nestRequestMoreInfo,
  nestStartReview,
  nestSubmitApplication,
  nestUploadAdditionalDocuments,
  tenantErrorMessage,
  type MappedApplicationBundle,
} from "@/app/lib/tenants-api";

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
  ) => Promise<PlatformActionResult<{ application: InsurerApplication }>>;
  lookupPublicApplication: (
    reference: string,
    email: string
  ) => Promise<InsurerApplication | null>;
  refreshApplications: () => Promise<void>;
  startReview: (
    actor: PlatformActor | null,
    applicationId: string
  ) => Promise<PlatformActionResult<null>>;
  requestMoreDocuments: (
    actor: PlatformActor | null,
    applicationId: string,
    reason: string,
    requestedDocTypes: ApplicationDocumentType[]
  ) => Promise<PlatformActionResult<null>>;
  uploadAdditionalDocuments: (
    applicationId: string,
    docs: SubmitApplicationInput["documents"],
    note: string
  ) => Promise<PlatformActionResult<null>>;
  verifyLicenceManually: (
    actor: PlatformActor | null,
    applicationId: string,
    input: RecordLicenceVerificationInput
  ) => Promise<PlatformActionResult<null>>;
  decideApplication: (
    actor: PlatformActor | null,
    applicationId: string,
    decision: "Approved" | "Rejected",
    reason: string,
    initialInviteRole?: UserRole
  ) => Promise<PlatformActionResult<{ application: InsurerApplication; invitation?: Invitation }>>;
  inviteApprovedCompany: (
    applicationId: string
  ) => Promise<PlatformActionResult<null>>;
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
    if (isBackendAuthConfigured() && loadBackendTokens()?.portal === "PLATFORM") {
      void nestListApplications()
        .then((bundles) => {
          writeStore(mergeApplicationBundles(readStore(), bundles));
        })
        .catch(() => undefined);
    }
  }, [isHydrated]);

  const value = useMemo<PlatformOnboardingContextValue>(() => {
    function upsertBundle(bundle: MappedApplicationBundle) {
      const current = readStore();
      const applications = [
        bundle.application,
        ...current.applications.filter((row) => row.id !== bundle.application.id),
      ];
      const documents = [
        ...bundle.documents,
        ...current.documents.filter((row) => row.applicationId !== bundle.application.id),
      ];
      const licenceVerifications = [
        ...bundle.licenceVerifications,
        ...current.licenceVerifications.filter(
          (row) => row.applicationId !== bundle.application.id
        ),
      ];
      const reviewHistory = [
        ...bundle.reviewHistory,
        ...current.reviewHistory.filter((row) => row.applicationId !== bundle.application.id),
      ];
      writeStore({
        ...current,
        applications,
        documents,
        licenceVerifications,
        reviewHistory,
      });
    }

    async function loadRemoteApplications() {
      if (!isBackendAuthConfigured() || loadBackendTokens()?.portal !== "PLATFORM") return;
      const bundles = await nestListApplications();
      writeStore(mergeApplicationBundles(readStore(), bundles));
    }

    return {
    state,
    isHydrated,
    async refreshApplications() {
      try {
        await loadRemoteApplications();
      } catch {
        return;
      }
    },
    async lookupPublicApplication(reference, email) {
      if (!reference.trim() || !email.trim()) return null;
      if (!isBackendAuthConfigured()) {
        return (
          readStore().applications.find(
            (row) =>
              row.id.toLowerCase() === reference.trim().toLowerCase() &&
              row.contactEmail.toLowerCase() === email.trim().toLowerCase()
          ) ?? null
        );
      }
      try {
        const bundle = await nestApplicationStatus(reference, email);
        upsertBundle(bundle);
        return bundle.application;
      } catch {
        return null;
      }
    },
    async submitApplication(input) {
      if (!isBackendAuthConfigured()) {
        const res = submitInsurerApplication(readStore(), input, new Date().toISOString());
        if (!res.ok) return res;
        writeStore(res.data.state);
        return { ok: true, data: { application: res.data.application }, info: res.info };
      }
      try {
        const bundle = await nestSubmitApplication(input);
        upsertBundle(bundle);
        return {
          ok: true,
          data: { application: bundle.application },
          info: `Application ${bundle.application.id} submitted for administrator review.`,
        };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to submit insurer application.") };
      }
    },
    async startReview(actor, applicationId) {
      if (!isBackendAuthConfigured()) {
        const res = startApplicationReview(readStore(), actor, applicationId, new Date().toISOString());
        if (!res.ok) return res;
        writeStore(res.data);
        return { ok: true, data: null, info: res.info };
      }
      try {
        upsertBundle(await nestStartReview(applicationId));
        return { ok: true, data: null, info: "Review started." };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to start review.") };
      }
    },
    async requestMoreDocuments(actor, applicationId, reason, requestedDocTypes) {
      if (!isBackendAuthConfigured()) {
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
      }
      try {
        upsertBundle(await nestRequestMoreInfo(applicationId, reason, requestedDocTypes));
        return { ok: true, data: null, info: "Additional documents requested." };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to request documents.") };
      }
    },
    async uploadAdditionalDocuments(applicationId, docs, note) {
      if (!isBackendAuthConfigured()) {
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
      }
      const current = readStore().applications.find((row) => row.id === applicationId);
      if (!current) {
        return { ok: false, error: "Look up the application with reference and email first." };
      }
      try {
        upsertBundle(
          await nestUploadAdditionalDocuments(applicationId, current.contactEmail, docs, note)
        );
        return { ok: true, data: null, info: "Follow-up documents submitted." };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to upload documents.") };
      }
    },
    async verifyLicenceManually(actor, applicationId, input) {
      if (!isBackendAuthConfigured()) {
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
      }
      try {
        upsertBundle(
          await nestRecordLicenceCheck(applicationId, {
            method: input.verificationMethod,
            result: input.result,
            notes: input.notes,
          })
        );
        return { ok: true, data: null, info: "Licence verification recorded." };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to record licence verification.") };
      }
    },
    async decideApplication(actor, applicationId, decision, reason, initialInviteRole) {
      const nowIso = new Date().toISOString();
      if (!isBackendAuthConfigured()) {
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
      }
      try {
        const result = await nestDecideApplication(applicationId, decision, reason);
        if (decision === "Rejected" && result.application) {
          upsertBundle(result.application);
          return {
            ok: true,
            data: { application: result.application.application },
            info: "Application rejected.",
          };
        }
        const refreshed = await nestGetApplication(applicationId).catch(() => null);
        if (refreshed) upsertBundle(refreshed);
        const application =
          refreshed?.application ??
          readStore().applications.find((row) => row.id === applicationId);
        if (result.companyId && application) {
          upsertApprovedCompanyWorkspace({
            id: result.companyId,
            name: application.companyName,
            applicationId: application.id,
            administratorName: application.contactPersonName,
            nowIso,
            licenseVerification: "Verified",
          });
        }
        return {
          ok: true,
          data: { application: application ?? ({} as InsurerApplication) },
          info:
            decision === "Approved"
              ? "Application approved. Invitation emailed to the register address. The applicant can activate it, then sign in."
              : "Application updated.",
        };
      } catch (error) {
        return { ok: false, error: tenantErrorMessage(error, "Unable to record the decision.") };
      }
    },
    async inviteApprovedCompany(applicationId) {
      if (!isBackendAuthConfigured()) {
        return {
          ok: false,
          error: "Invitations in demo mode are issued from the approval action.",
        };
      }
      try {
        await nestInviteApprovedApplication(applicationId);
        const refreshed = await nestGetApplication(applicationId).catch(() => null);
        if (refreshed) upsertBundle(refreshed);
        return {
          ok: true,
          data: null,
          info: "Invitation emailed. The applicant can activate it, then sign in to the dashboard.",
        };
      } catch (error) {
        return {
          ok: false,
          error: tenantErrorMessage(error, "Unable to send the company invitation."),
        };
      }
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
  };
  }, [state, isHydrated]);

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
