"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  applicationsForApplicant,
  createDraftApplication,
  expireDraftApplications,
  saveDraftApplication,
  submitInsurerApplication,
  withdrawInsurerApplication,
  type ApplicationActionResult,
  type InsurerApplication,
  type InsurerApplicationDetails,
  type InsurerApplicantGate,
} from "@/app/lib/insurer-application-core";
import { PENDING_COMPANY_REGISTRATION_KEY } from "@/app/lib/tenants-api";

const STORAGE_KEY = "accisure_insurer_applications_v1";
const EMPTY_APPLICATIONS: InsurerApplication[] = [];

function emptySubscribe() {
  return () => undefined;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let memory: InsurerApplication[] | null = null;

function readApplications(): InsurerApplication[] {
  if (memory) return memory;
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "");
    memory = Array.isArray(parsed?.applications) ? parsed.applications : [];
  } catch {
    memory = [];
  }
  return memory ?? [];
}

function writeApplications(applications: InsurerApplication[]) {
  memory = applications;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ applications }));
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function nextApplicationId(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `app-${Date.now().toString(36)}-${random}`;
}

interface InsurerApplicationContextValue {
  applications: InsurerApplication[];
  isHydrated: boolean;
  startDraft: () => ApplicationActionResult;
  saveDraft: (
    applicationId: string,
    details: InsurerApplicationDetails
  ) => ApplicationActionResult;
  submitDraft: (
    applicationId: string,
    details: InsurerApplicationDetails
  ) => ApplicationActionResult;
  withdraw: (applicationId: string) => ApplicationActionResult;
}

const InsurerApplicationContext =
  createContext<InsurerApplicationContextValue | null>(null);

function missingApplicant(applications: InsurerApplication[]): ApplicationActionResult {
  return {
    ok: false,
    error: "Sign in with a verified applicant account before managing an application.",
    applications,
  };
}

export function InsurerApplicationProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth();
  const { state: onboardingState, submitApplication: submitOnboardingApplication } =
    usePlatformOnboarding();
  const applications = useSyncExternalStore(
    subscribe,
    readApplications,
    () => EMPTY_APPLICATIONS
  );
  const isHydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const value = useMemo<InsurerApplicationContextValue>(() => {
    const applicant: InsurerApplicantGate | null = currentUser
      ? { id: currentUser.id, emailVerified: currentUser.emailVerified }
      : null;

    function persist(result: ApplicationActionResult) {
      if (result.applications !== readApplications()) writeApplications(result.applications);
      return result;
    }

    return {
      applications,
      isHydrated,
      startDraft() {
        if (!applicant || !currentUser) return missingApplicant(applications);
        let pending: {
          email?: string;
          legalName?: string;
          phone?: string;
          representativeTitle?: string;
        } | null = null;
        if (typeof window !== "undefined") {
          try {
            pending = JSON.parse(
              window.localStorage.getItem(PENDING_COMPANY_REGISTRATION_KEY) ?? ""
            );
          } catch {
            pending = null;
          }
        }
        const sameCompany =
          pending &&
          pending.email?.toLowerCase() === currentUser.email.toLowerCase();
        const initialDetails = {
          legalName:
            (sameCompany ? pending?.legalName : undefined) ||
            currentUser.companyLegalName ||
            "",
          officialEmail: currentUser.email,
          phone: (sameCompany ? pending?.phone : undefined) || currentUser.phone || "",
          representativeTitle:
            (sameCompany ? pending?.representativeTitle : undefined) || "",
        };
        const result = persist(
          createDraftApplication({
            applicant,
            applications,
            now: new Date().toISOString(),
            id: nextApplicationId(),
            initialDetails,
          })
        );
        if (result.ok && sameCompany && typeof window !== "undefined") {
          window.localStorage.removeItem(PENDING_COMPANY_REGISTRATION_KEY);
        }
        return result;
      },
      saveDraft(applicationId, details) {
        if (!applicant) return missingApplicant(applications);
        return persist(
          saveDraftApplication({
            applicant,
            applications,
            applicationId,
            details,
            now: new Date().toISOString(),
          })
        );
      },
      submitDraft(applicationId, details) {
        if (!applicant) return missingApplicant(applications);
        const saved = saveDraftApplication({
          applicant,
          applications,
          applicationId,
          details,
          now: new Date().toISOString(),
        });
        if (!saved.ok) return persist(saved);
        const submitted = submitInsurerApplication({
          applicant,
          applications: saved.applications,
          applicationId,
          now: new Date().toISOString(),
        });
        if (submitted.ok && currentUser) {
          const refNo = submitted.application.referenceNumber ?? details.registrationNumber;
          const alreadyForwarded = onboardingState.applications.some(
            (existing) =>
              existing.contactEmail.toLowerCase() === details.officialEmail.trim().toLowerCase() &&
              existing.registrationNumber.trim().toUpperCase() ===
                details.registrationNumber.trim().toUpperCase() &&
              existing.status !== "Rejected"
          );
          if (!alreadyForwarded) {
            const docKindMap = {
              "business-registration": "Company Registration",
              "authorization-letter": "Insurance Authorization",
              "insurance-license": "Insurance Licence",
              "tax-certificate": "Additional Document",
            } as const;
            const today = new Date().toISOString().slice(0, 10);
            const nextYear = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
            void submitOnboardingApplication({
              companyName: details.legalName,
              registrationNumber: details.registrationNumber,
              tinNumber: details.taxIdentificationNumber,
              headOfficeAddress: details.registeredAddress,
              region: "Addis Ababa",
              city: "Addis Ababa",
              contactPersonName:
                `${currentUser.firstName} ${currentUser.lastName}`.trim() ||
                details.representativeTitle,
              contactEmail: details.officialEmail,
              contactPhone: details.phone,
              licenceNumber: refNo,
              issuingAuthority: "National Bank of Ethiopia (NBE)",
              authorizedClasses: ["Third-Party Motor", "Comprehensive Motor"],
              licenceIssueDate: today,
              licenceExpiryDate: nextYear,
              documents: details.documents.map((doc) => ({
                docType: docKindMap[doc.kind],
                fileName: doc.fileName,
                mimeType: "application/pdf",
                sizeBytes: 0,
              })),
            });
          }
        }
        return persist(submitted);
      },
      withdraw(applicationId) {
        if (!applicant) return missingApplicant(applications);
        return persist(
          withdrawInsurerApplication({
            applicant,
            applications,
            applicationId,
            now: new Date().toISOString(),
          })
        );
      },
    };
  }, [applications, currentUser, isHydrated, onboardingState.applications, submitOnboardingApplication]);

  const visible = currentUser
    ? applicationsForApplicant(
        expireDraftApplications(value.applications, new Date().toISOString()),
        currentUser.id
      )
    : [];

  return (
    <InsurerApplicationContext.Provider value={{ ...value, applications: visible }}>
      {children}
    </InsurerApplicationContext.Provider>
  );
}

export function useInsurerApplications() {
  const context = useContext(InsurerApplicationContext);
  if (!context) {
    throw new Error("useInsurerApplications must be used inside InsurerApplicationProvider");
  }
  return context;
}
