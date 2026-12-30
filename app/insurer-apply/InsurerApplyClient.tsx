"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Search, ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import {
  AlertBanner,
  Button,
  DatePicker,
  FileUpload,
  TextArea,
  TextInput,
  type UploadedFileItem,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import type { ApplicationDocumentType } from "@/app/lib/platform-onboarding-types";
import {
  readPendingCompanyRegistration,
  resolveTrackStatusLookup,
} from "@/app/lib/tenants-api";
import { nestListPublicPlans } from "@/app/lib/public-api";
import { CompanyPlanChoice } from "@/app/components/auth/CompanyPlanChoice";
import {
  buildOnboardingRequirementNote,
  DEFAULT_PLAN_OPTIONS,
  findPlanOption,
  mapModeQueryToChoice,
  mapPlanQueryToCode,
  toPlanOptionItems,
  type CompanyOnboardingChoice,
  type PlanOptionItem,
} from "@/app/components/auth/company-plan-option";
import {
  ApplicationProcessSidebar,
  ApplicationStatusPanel,
} from "./ApplicationStatusPanel";

const MOTOR_CLASSES = [
  "Third-Party Motor",
  "Comprehensive Motor",
  "Commercial Fleet",
];

export function InsurerApplyClient() {
  const { state, submitApplication, uploadAdditionalDocuments, lookupPublicApplication } =
    usePlatformOnboarding();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"apply" | "status">("apply");

  // New application form state
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [headOfficeAddress, setHeadOfficeAddress] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [city, setCity] = useState("Addis Ababa");
  const [contactPersonName, setContactPersonName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("National Bank of Ethiopia (NBE)");
  const [authorizedClasses, setAuthorizedClasses] = useState<string[]>(["Third-Party Motor"]);
  const [licenceIssueDate, setLicenceIssueDate] = useState("");
  const [licenceExpiryDate, setLicenceExpiryDate] = useState("");
  const [preferredPlanCode, setPreferredPlanCode] = useState("starter");
  const [onboardingChoice, setOnboardingChoice] =
    useState<CompanyOnboardingChoice>("trial");
  const [planOptions, setPlanOptions] =
    useState<PlanOptionItem[]>(DEFAULT_PLAN_OPTIONS);
  const [expectedEmployees, setExpectedEmployees] = useState("");
  const [expectedBranches, setExpectedBranches] = useState("");
  const [requiredModules, setRequiredModules] = useState<string[]>(["crm", "claims"]);
  const [additionalRequirements, setAdditionalRequirements] = useState("");
  const selectedPlanOption = findPlanOption(planOptions, preferredPlanCode);

  const [regFiles, setRegFiles] = useState<UploadedFileItem[]>([]);
  const [authFiles, setAuthFiles] = useState<UploadedFileItem[]>([]);
  const [licenceFiles, setLicenceFiles] = useState<UploadedFileItem[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Status & additional document upload lookup
  const [lookupId, setLookupId] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [extraFiles, setExtraFiles] = useState<UploadedFileItem[]>([]);
  const [extraDocType, setExtraDocType] = useState<ApplicationDocumentType>("Additional Document");
  const [extraNote, setExtraNote] = useState("");
  const [extraError, setExtraError] = useState<string | null>(null);

  const [remoteMatchedApp, setRemoteMatchedApp] = useState<
    (typeof state.applications)[number] | null
  >(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const plan = searchParams.get("plan");
    const mode = searchParams.get("mode");
    if (plan) {
      const mapped = mapPlanQueryToCode(plan);
      setPreferredPlanCode(mapped);
      setOnboardingChoice(mapModeQueryToChoice(mode, mapped));
      if (mapped === "business") {
        setRequiredModules(["crm", "claims", "investigations", "finance", "garage"]);
      } else if (mapped === "enterprise") {
        setRequiredModules([
          "crm",
          "claims",
          "investigations",
          "finance",
          "garage",
          "compliance",
        ]);
      }
    } else if (mode) {
      setOnboardingChoice(mapModeQueryToChoice(mode));
    }
    if (searchParams.get("tab") === "status") {
      setTab("status");
    }
    const lookup = resolveTrackStatusLookup({
      queryReference: searchParams.get("reference"),
      queryEmail: searchParams.get("email"),
      pending: readPendingCompanyRegistration(),
    });
    if (lookup.reference) setLookupId(lookup.reference);
    if (lookup.email) setLookupEmail(lookup.email);

    let cancelled = false;
    void nestListPublicPlans()
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setPlanOptions(toPlanOptionItems(rows));
        }
      })
      .catch(() => {
        // Keep default plan options when the catalog endpoint is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const localMatchedApp =
    state.applications.find(
      (a) =>
        a.id.toLowerCase() === lookupId.trim().toLowerCase() &&
        a.contactEmail.toLowerCase() === lookupEmail.trim().toLowerCase()
    ) ?? null;
  const matchedApp = remoteMatchedApp ?? localMatchedApp;

  const lookupRef = useRef(lookupPublicApplication);
  lookupRef.current = lookupPublicApplication;

  useEffect(() => {
    if (!lookupId.trim() || !lookupEmail.trim()) {
      setRemoteMatchedApp(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void lookupRef.current(lookupId, lookupEmail).then((application) => {
        setRemoteMatchedApp(application);
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [lookupEmail, lookupId]);

  const matchedInvitation =
    state.invitations.find((invitation) => {
      const emailMatch =
        invitation.email.toLowerCase() === lookupEmail.trim().toLowerCase();
      if (!emailMatch) return false;
      if (
        lookupId.trim() &&
        invitation.id.toLowerCase() === lookupId.trim().toLowerCase()
      ) {
        return true;
      }
      return Boolean(
        matchedApp && invitation.applicationId === matchedApp.id
      );
    }) ?? null;

  function toggleClass(cls: string) {
    setAuthorizedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const docs = [
      ...regFiles.map((f) => ({
        docType: "Company Registration" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
        previewDataUrl: f.dataUrl,
      })),
      ...authFiles.map((f) => ({
        docType: "Insurance Authorization" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
        previewDataUrl: f.dataUrl,
      })),
      ...licenceFiles.map((f) => ({
        docType: "Insurance Licence" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
        previewDataUrl: f.dataUrl,
      })),
    ];

    const res = await submitApplication({
      companyName,
      registrationNumber,
      tinNumber,
      headOfficeAddress,
      region,
      city,
      contactPersonName,
      contactEmail,
      contactPhone,
      licenceNumber,
      issuingAuthority,
      authorizedClasses,
      licenceIssueDate,
      licenceExpiryDate,
      preferredPlanCode,
      expectedEmployees: expectedEmployees.trim() ? Number(expectedEmployees) : undefined,
      expectedBranches: expectedBranches.trim() ? Number(expectedBranches) : undefined,
      requiredModules,
      additionalRequirements: buildOnboardingRequirementNote({
        choice: onboardingChoice,
        planCode: preferredPlanCode,
        plans: planOptions,
        extraNote: additionalRequirements,
      }),
      documents: docs,
    });

    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }

    setSubmittedRef(res.data.application.id);
    setLookupId(res.data.application.id);
    setLookupEmail(res.data.application.contactEmail);
    showToast({
      type: "success",
      title: "Insurer application submitted",
      message: `System reference ${res.data.application.id}. A 6-digit OTP was emailed to ${res.data.application.contactEmail}.`,
    });
  }

  async function handleUploadAdditional(e: React.FormEvent) {
    e.preventDefault();
    if (!matchedApp) return;
    setExtraError(null);
    const res = await uploadAdditionalDocuments(
      matchedApp.id,
      extraFiles.map((f) => ({
        docType: extraDocType,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
        previewDataUrl: f.dataUrl,
      })),
      extraNote
    );
    if (!res.ok) {
      setExtraError(res.error);
      return;
    }
    showToast({
      type: "success",
      title: "Documents uploaded",
      message: `${matchedApp.id} returned to Under Review.`,
    });
    setExtraFiles([]);
    setExtraNote("");
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <h1 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
            {tab === "status"
              ? "Track Your Application Status"
              : "Register Your Insurance Company on AcciSure"}
          </h1>
          <p className="text-sm text-navy/70">
            {tab === "status"
              ? "Enter your application reference number and registered email address to track approval progress, upload requested documents, and activate your workspace after approval."
              : "Submit your company registration, insurance authorization documents, and motor insurance licence for administrator review and manual verification."}
          </p>
        </div>

        <div className="mt-6 flex gap-2 border-b border-navy/10 pb-3">
          <Button
            variant={tab === "apply" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("apply")}
          >
            New Application
          </Button>
          <Button
            variant={tab === "status" ? "primary" : "outline"}
            size="sm"
            leftIcon={<Search className="h-3.5 w-3.5" />}
            onClick={() => setTab("status")}
          >
            Track Status
          </Button>
        </div>

        {tab === "apply" ? (
          <div className="mt-6 space-y-5">
            <AlertBanner
              type="info"
              title="Manual Document Review Process"
              message="All submitted registration and licensing documents undergo manual verification by a Platform Administrator. Once approved, an onboarding invitation is issued to your designated representative."
            />

            {submittedRef ? (
              <div className={`${panel} space-y-4 p-6`}>
                <div className="flex items-center gap-2 text-success">
                  <CheckCircle2 className="h-6 w-6" />
                  <h2 className="text-lg font-bold text-navy">Application Submitted Successfully</h2>
                </div>
                <p className="text-sm text-midnight">
                  The system assigned application reference{" "}
                  <span className="rounded bg-page px-2 py-0.5 font-mono font-bold text-primary">
                    {submittedRef}
                  </span>
                  . Keep this reference and your contact email to track review status or upload requested follow-up documents.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={() => setTab("status")}>
                    Track Application Status
                  </Button>
                  <p className="w-full text-sm text-navy/70">
                    Company sign in opens after a platform admin approves this
                    application and emails the invitation to this register address, and you activate it.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication} className={`${panel} space-y-6 p-6`}>
                {submitError && <AlertBanner type="error" message={submitError} />}

                <div className="space-y-4">
                  <h2 className="border-b border-navy/10 pb-2 text-base font-bold text-navy">
                    Company Registration Information
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Legal Company Name"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder=""
                    />
                    <TextInput
                      label="Commercial Registration Number"
                      required
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder=""
                    />
                    <TextInput
                      label="TIN Number"
                      required
                      value={tinNumber}
                      onChange={(e) => setTinNumber(e.target.value)}
                      placeholder=""
                    />
                    <TextInput
                      label="Head Office Street Address"
                      required
                      value={headOfficeAddress}
                      onChange={(e) => setHeadOfficeAddress(e.target.value)}
                    />
                    <TextInput
                      label="Region"
                      required
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                    />
                    <TextInput
                      label="City"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="border-b border-navy/10 pb-2 text-base font-bold text-navy">
                    Authorized Representative
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <TextInput
                      label="Contact Person Name"
                      required
                      value={contactPersonName}
                      onChange={(e) => setContactPersonName(e.target.value)}
                    />
                    <TextInput
                      label="Official Email"
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                    <TextInput
                      label="Phone (+251)"
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      onBlur={() => {
                        const norm = normalizeEthiopianPhone(contactPhone);
                        if (norm) setContactPhone(norm);
                      }}
                      placeholder="+251"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="border-b border-navy/10 pb-2 text-base font-bold text-navy">
                    Insurance Licence Details
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Insurance Licence Number"
                      required
                      value={licenceNumber}
                      onChange={(e) => setLicenceNumber(e.target.value)}
                      placeholder=""
                    />
                    <TextInput
                      label="Issuing Authority"
                      required
                      value={issuingAuthority}
                      onChange={(e) => setIssuingAuthority(e.target.value)}
                    />
                    <DatePicker
                      label="Licence Issue Date"
                      required
                      value={licenceIssueDate}
                      onChange={(e) => setLicenceIssueDate(e.target.value)}
                    />
                    <DatePicker
                      label="Licence Expiry Date"
                      required
                      value={licenceExpiryDate}
                      onChange={(e) => setLicenceExpiryDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-midnight">Authorized Motor Classes</p>
                    <div className="flex flex-wrap gap-2">
                      {MOTOR_CLASSES.map((cls) => {
                        const active = authorizedClasses.includes(cls);
                        return (
                          <label
                            key={cls}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                              active
                                ? "border-primary bg-primary/8 text-primary"
                                : "border-navy/15 bg-page text-navy/75"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => toggleClass(cls)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{cls}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="border-b border-navy/10 pb-2 text-base font-bold text-navy">
                    Subscription request
                  </h2>
                  <CompanyPlanChoice
                    choice={onboardingChoice}
                    onChoiceChange={setOnboardingChoice}
                    selectedPlanCode={preferredPlanCode}
                    onPlanCodeChange={setPreferredPlanCode}
                    plans={planOptions}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Expected employees"
                      type="number"
                      min={1}
                      value={expectedEmployees}
                      onChange={(e) => setExpectedEmployees(e.target.value)}
                    />
                    <TextInput
                      label="Expected branches"
                      type="number"
                      min={1}
                      value={expectedBranches}
                      onChange={(e) => setExpectedBranches(e.target.value)}
                    />
                  </div>
                  {selectedPlanOption?.code === "custom" ? (
                    <p className="text-sm text-navy/70">
                      Custom proposals are quoted after review.
                    </p>
                  ) : selectedPlanOption && selectedPlanOption.monthlyPriceEtb > 0 ? (
                    <p className="text-sm text-navy/70">
                      {selectedPlanOption.monthlyPriceEtb.toLocaleString("en-US")} ETB / month ·{" "}
                      {selectedPlanOption.yearlyPriceEtb.toLocaleString("en-US")} ETB / year
                      {selectedPlanOption.trialEligible && selectedPlanOption.trialDays > 0
                        ? ` · ${selectedPlanOption.trialDays}-day free trial`
                        : ""}
                    </p>
                  ) : selectedPlanOption?.trialEligible &&
                    selectedPlanOption.trialDays > 0 ? (
                    <p className="text-sm text-navy/70">
                      {selectedPlanOption.trialDays}-day free trial
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {["crm", "claims", "investigations", "finance", "garage", "compliance"].map(
                      (moduleName) => {
                        const active = requiredModules.includes(moduleName);
                        return (
                          <label
                            key={moduleName}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                              active
                                ? "border-primary bg-primary/8 text-primary"
                                : "border-navy/15 bg-page text-navy/75"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setRequiredModules((prev) =>
                                  prev.includes(moduleName)
                                    ? prev.filter((item) => item !== moduleName)
                                    : [...prev, moduleName]
                                )
                              }
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{moduleName}</span>
                          </label>
                        );
                      }
                    )}
                  </div>
                  <TextArea
                    label="Additional requirements"
                    rows={3}
                    value={additionalRequirements}
                    onChange={(e) => setAdditionalRequirements(e.target.value)}
                  />
                </div>

                <div className="space-y-4">
                  <h2 className="border-b border-navy/10 pb-2 text-base font-bold text-navy">
                    Required Verification Documents
                  </h2>
                  <FileUpload
                    label="1. Company Registration Certificate"
                    files={regFiles}
                    onChange={setRegFiles}
                    multiple={false}
                  />
                  <FileUpload
                    label="2. Insurance Authorization Document (Board / Representative Letter)"
                    files={authFiles}
                    onChange={setAuthFiles}
                    multiple={false}
                  />
                  <FileUpload
                    label="3. Valid Insurance Licence Copy"
                    files={licenceFiles}
                    onChange={setLicenceFiles}
                    multiple={false}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  leftIcon={<ShieldCheck className="h-4 w-4" />}
                >
                  Submit Insurer Application
                </Button>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:items-start">
            <ApplicationProcessSidebar />
            <ApplicationStatusPanel
              lookupId={lookupId}
              lookupEmail={lookupEmail}
              onLookupIdChange={setLookupId}
              onLookupEmailChange={setLookupEmail}
              matchedApp={matchedApp}
              matchedInvitation={matchedInvitation}
              extraFiles={extraFiles}
              onExtraFilesChange={setExtraFiles}
              extraDocType={extraDocType}
              onExtraDocTypeChange={setExtraDocType}
              extraNote={extraNote}
              onExtraNoteChange={setExtraNote}
              extraError={extraError}
              onUploadAdditional={handleUploadAdditional}
            />
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
