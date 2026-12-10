"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, CheckCircle2, FileUp, Search, ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import {
  AlertBanner,
  Button,
  DatePicker,
  FileUpload,
  StatusBadge,
  TextArea,
  TextInput,
  type UploadedFileItem,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import type { ApplicationDocumentType } from "@/app/lib/platform-onboarding-types";

const MOTOR_CLASSES = [
  "Third-Party Motor",
  "Comprehensive Motor",
  "Commercial Fleet",
];

export default function InsurerApplyPage() {
  const searchParams = useSearchParams();
  const { state, submitApplication, uploadAdditionalDocuments } = usePlatformOnboarding();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"apply" | "status">("apply");

  useEffect(() => {
    if (searchParams.get("tab") === "status") {
      setTab("status");
    }
  }, [searchParams]);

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

  const [regFiles, setRegFiles] = useState<UploadedFileItem[]>([]);
  const [authFiles, setAuthFiles] = useState<UploadedFileItem[]>([]);
  const [licenceFiles, setLicenceFiles] = useState<UploadedFileItem[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Status & additional document upload lookup
  const [lookupId, setLookupId] = useState("APP-ETH-2026-002");
  const [lookupEmail, setLookupEmail] = useState("compliance@awashdirect-demo.et");
  const [extraFiles, setExtraFiles] = useState<UploadedFileItem[]>([]);
  const [extraDocType, setExtraDocType] = useState<ApplicationDocumentType>("Additional Document");
  const [extraNote, setExtraNote] = useState("");
  const [extraError, setExtraError] = useState<string | null>(null);

  const matchedApp = state.applications.find(
    (a) =>
      a.id.toLowerCase() === lookupId.trim().toLowerCase() &&
      a.contactEmail.toLowerCase() === lookupEmail.trim().toLowerCase()
  );

  function toggleClass(cls: string) {
    setAuthorizedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  }

  function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const docs = [
      ...regFiles.map((f) => ({
        docType: "Company Registration" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
      })),
      ...authFiles.map((f) => ({
        docType: "Insurance Authorization" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
      })),
      ...licenceFiles.map((f) => ({
        docType: "Insurance Licence" as const,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
      })),
    ];

    const res = submitApplication({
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
      message: `Reference ${res.data.application.id} created for manual review.`,
    });
  }

  function handleUploadAdditional(e: React.FormEvent) {
    e.preventDefault();
    if (!matchedApp) return;
    setExtraError(null);
    const res = uploadAdditionalDocuments(
      matchedApp.id,
      extraFiles.map((f) => ({
        docType: extraDocType,
        fileName: f.name,
        mimeType: f.type || "application/pdf",
        sizeBytes: f.size,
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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            Insurer Onboarding (ACC-PLAT-03)
          </span>
          <h1 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
            Register Your Insurance Company on AcciSure
          </h1>
          <p className="text-sm text-navy/70">
            Submit your company registration, insurance authorization documents, and motor insurance licence for administrator review and manual verification.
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
            Check Status / Upload Requested Docs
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
                  Your application reference is{" "}
                  <span className="rounded bg-page px-2 py-0.5 font-mono font-bold text-primary">
                    {submittedRef}
                  </span>
                  . Keep this reference and your contact email to track review status or upload requested follow-up documents.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={() => setTab("status")}>
                    Track Application Status
                  </Button>
                  <Link href="/login">
                    <Button variant="outline" size="sm">
                      Go to Sign In
                    </Button>
                  </Link>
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
                      placeholder="e.g. Lion Motor Insurance S.C."
                    />
                    <TextInput
                      label="Commercial Registration Number"
                      required
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder="MT/AA/..."
                    />
                    <TextInput
                      label="TIN Number"
                      required
                      value={tinNumber}
                      onChange={(e) => setTinNumber(e.target.value)}
                      placeholder="10-digit TIN"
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
                      placeholder="+251911000000"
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
                      placeholder="NBE-INS-MOT-..."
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
          <div className="mt-6 space-y-5">
            <div className={`${panel} space-y-4 p-6`}>
              <h2 className="text-base font-bold text-navy">
                Application Lookup &amp; Additional Document Upload
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Application Reference ID"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  placeholder="APP-ETH-2026-002"
                />
                <TextInput
                  label="Registered Contact Email"
                  type="email"
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  placeholder="compliance@awashdirect-demo.et"
                />
              </div>

              {!matchedApp ? (
                <AlertBanner
                  type="info"
                  message="Enter an Application ID and matching contact email (try the pre-filled demo APP-ETH-2026-002) to inspect status or upload requested documents."
                />
              ) : (
                <div className="space-y-4 border-t border-navy/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-navy">{matchedApp.companyName}</p>
                      <p className="text-xs text-navy/65">
                        Licence {matchedApp.licenceNumber} · Updated {matchedApp.updatedAt.slice(0, 10)}
                      </p>
                    </div>
                    <StatusBadge status={matchedApp.status} showDot />
                  </div>

                  {matchedApp.status === "Additional Documents Requested" && (
                    <>
                      <AlertBanner
                        type="warning"
                        title="Administrator Requested Additional Documents"
                        message={matchedApp.lastAdminRequestNote ?? "Please attach the requested follow-up documents."}
                      />
                      <form onSubmit={handleUploadAdditional} className="space-y-4 rounded-2xl bg-page p-4">
                        {extraError && <AlertBanner type="error" message={extraError} />}
                        <FileUpload
                          label="Upload Requested Follow-Up Document(s)"
                          files={extraFiles}
                          onChange={setExtraFiles}
                        />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block space-y-1.5 text-sm font-medium text-midnight">
                            <span>Document Category</span>
                            <select
                              value={extraDocType}
                              onChange={(e) => setExtraDocType(e.target.value as ApplicationDocumentType)}
                              className="min-h-10 w-full rounded-md border border-navy/55 bg-card px-3 py-2 text-sm text-midnight"
                            >
                              <option value="Additional Document">Additional Document</option>
                              <option value="Insurance Authorization">Insurance Authorization</option>
                              <option value="Insurance Licence">Insurance Licence</option>
                              <option value="Company Registration">Company Registration</option>
                            </select>
                          </label>
                          <TextArea
                            label="Response Note"
                            rows={2}
                            value={extraNote}
                            onChange={(e) => setExtraNote(e.target.value)}
                            placeholder="Explain the uploaded correction..."
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          leftIcon={<FileUp className="h-4 w-4" />}
                        >
                          Submit Follow-Up Documents
                        </Button>
                      </form>
                    </>
                  )}

                  {matchedApp.decisionReason && (
                    <AlertBanner
                      type={matchedApp.status === "Approved" ? "success" : "error"}
                      title={`Decision: ${matchedApp.status}`}
                      message={matchedApp.decisionReason}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
