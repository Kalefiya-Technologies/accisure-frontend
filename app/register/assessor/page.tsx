"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  CheckboxField,
  SelectDropdown,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  nestSubmitAssessorFirmApplication,
  publicErrorMessage,
  type AssessorApplicationDocUpload,
} from "@/app/lib/public-api";

const SCOPES = [
  { value: "ACCIDENT_INVESTIGATION", label: "Accident Investigation" },
  { value: "DAMAGE_VALUATION", label: "Damage Valuation" },
  { value: "TOTAL_LOSS_VERIFICATION", label: "Total Loss Verification" },
  { value: "FRAUD_INVESTIGATION", label: "Fraud Investigation" },
];

const DOC_SLOTS: Array<{
  docType: AssessorApplicationDocUpload["docType"];
  label: string;
  required: boolean;
}> = [
  { docType: "BUSINESS_REGISTRATION", label: "Business Registration Certificate", required: true },
  { docType: "PROFESSIONAL_LICENSE", label: "Valid Business / Professional License", required: true },
  { docType: "TIN_CERTIFICATE", label: "TIN Certificate", required: true },
  { docType: "REPRESENTATIVE_ID", label: "Authorized Representative Identification", required: true },
  { docType: "QUALIFICATION_CERTIFICATE", label: "Additional Professional Qualification (optional)", required: false },
];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function RegisterAssessorFirmPage() {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);

  // Step 1: Company info
  const [legalCompanyName, setLegalCompanyName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [businessRegNumber, setBusinessRegNumber] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [businessType, setBusinessType] = useState("Private Limited Company (PLC)");
  const [yearEstablished, setYearEstablished] = useState("2020");
  const [businessAddress, setBusinessAddress] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [city, setCity] = useState("Addis Ababa");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");

  // Step 2: Licensing info
  const [licenseNumber, setLicenseNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [licenseIssueDate, setLicenseIssueDate] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [specializations, setSpecializations] = useState<string[]>([
    "ACCIDENT_INVESTIGATION",
    "DAMAGE_VALUATION",
  ]);

  // Step 3: Authorized representative
  const [repFullName, setRepFullName] = useState("");
  const [repPosition, setRepPosition] = useState("");
  const [repEmail, setRepEmail] = useState("");
  const [repPhone, setRepPhone] = useState("");
  const [repAuthorized, setRepAuthorized] = useState(false);

  // Step 4: Documents
  const [docsByType, setDocsByType] = useState<
    Partial<Record<AssessorApplicationDocUpload["docType"], AssessorApplicationDocUpload>>
  >({});

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{
    referenceNumber: string;
    status: string;
  } | null>(null);

  function toggleScope(scope: string, checked: boolean) {
    setSpecializations((prev) =>
      checked ? Array.from(new Set([...prev, scope])) : prev.filter((s) => s !== scope)
    );
  }

  async function handleFileSelect(
    docType: AssessorApplicationDocUpload["docType"],
    file: File | null
  ) {
    if (!file) return;
    const mimeType =
      file.type === "image/png"
        ? "image/png"
        : file.type === "application/pdf"
          ? "application/pdf"
          : "image/jpeg";
    const fileBase64 = await readFileAsBase64(file);
    setDocsByType((prev) => ({
      ...prev,
      [docType]: { docType, fileName: file.name, mimeType, fileBase64 },
    }));
  }

  async function handleSubmit(saveAsDraft: boolean) {
    setError(null);
    if (!repAuthorized) {
      setError("Please confirm authorization to represent the firm in Step 3.");
      return;
    }
    const documents = Object.values(docsByType).filter(
      (d): d is AssessorApplicationDocUpload => Boolean(d)
    );
    if (!saveAsDraft) {
      const missing = DOC_SLOTS.filter((s) => s.required && !docsByType[s.docType]);
      if (missing.length > 0) {
        setError(`Please upload all required documents: ${missing.map((m) => m.label).join(", ")}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await nestSubmitAssessorFirmApplication({
        saveAsDraft,
        legalCompanyName: legalCompanyName.trim(),
        tradeName: tradeName.trim() || undefined,
        businessRegNumber: businessRegNumber.trim(),
        tinNumber: tinNumber.trim(),
        businessType: businessType.trim(),
        yearEstablished: Number(yearEstablished) || 2020,
        businessAddress: businessAddress.trim(),
        region: region.trim(),
        city: city.trim(),
        businessEmail: businessEmail.trim(),
        businessPhone: businessPhone.trim(),
        licenseNumber: licenseNumber.trim(),
        issuingAuthority: issuingAuthority.trim(),
        licenseIssueDate,
        licenseExpiryDate,
        specializations,
        repFullName: repFullName.trim(),
        repPosition: repPosition.trim(),
        repEmail: repEmail.trim(),
        repPhone: repPhone.trim(),
        repAuthorized,
        documents,
      });
      setSubmittedRef({ referenceNumber: res.referenceNumber, status: res.status });
      showToast({
        type: "success",
        title: saveAsDraft ? "Application draft saved" : "Application submitted",
        message: `Reference ${res.referenceNumber} (${res.status}).`,
      });
    } catch (caught) {
      setError(publicErrorMessage(caught, "Unable to submit the assessor firm application."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="lg" backHref="/assessor/login" backLabel="Back to Assessor Sign In">
      <div className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            External Independent Assessor Portal
          </p>
          <h1 className="font-display text-2xl text-navy">Register Your Assessor Firm</h1>
          <p className="text-sm text-navy/65">
            Submit your firm details and licensing documents for Platform Administrator verification. Individual assessor accounts are invited after firm approval.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        {submittedRef ? (
          <div className="space-y-4 rounded-xl border border-success/40 bg-success/5 p-5 text-sm">
            <p className="font-semibold text-navy">
              Application {submittedRef.status === "DRAFT" ? "saved as draft" : "submitted for verification"}
            </p>
            <p className="text-navy/80">
              Application Reference:{" "}
              <span className="font-mono font-bold text-primary">
                {submittedRef.referenceNumber}
              </span>{" "}
              · Status: <span className="font-semibold">{submittedRef.status}</span>
            </p>
            <p className="text-xs text-navy/65">
              Save this reference number. Once the Platform Administrator approves your firm, your authorized representative will receive credentials to sign in and invite individual assessors.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register/assessor/status">
                <Button variant="primary">Check Application Status</Button>
              </Link>
              <Link href="/assessor/login">
                <Button variant="outline">Back to Sign In</Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2 text-xs font-semibold">
              {[
                { n: 1, label: "1. Company" },
                { n: 2, label: "2. Licensing" },
                { n: 3, label: "3. Representative" },
                { n: 4, label: "4. Documents" },
              ].map((item) => (
                <button
                  key={item.n}
                  type="button"
                  onClick={() => setStep(item.n)}
                  className={`rounded-lg border px-3 py-2 text-left transition ${
                    step === item.n
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-page text-navy/70"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {step === 1 ? (
              <div className="grid gap-3 rounded-xl border border-border bg-page/60 p-4 sm:grid-cols-2">
                <TextInput label="Legal Company Name" required value={legalCompanyName} onChange={(e) => setLegalCompanyName(e.target.value)} />
                <TextInput label="Trade Name (optional)" value={tradeName} onChange={(e) => setTradeName(e.target.value)} />
                <TextInput label="Business Registration Number" required value={businessRegNumber} onChange={(e) => setBusinessRegNumber(e.target.value)} />
                <TextInput label="TIN (10 digits)" required value={tinNumber} onChange={(e) => setTinNumber(e.target.value)} />
                <SelectDropdown
                  label="Business Type"
                  value={businessType}
                  options={[
                    { value: "Private Limited Company (PLC)", label: "Private Limited Company (PLC)" },
                    { value: "Sole Proprietorship", label: "Sole Proprietorship" },
                    { value: "Partnership", label: "Partnership" },
                    { value: "Share Company", label: "Share Company" },
                  ]}
                  onChange={(e) => setBusinessType(e.target.value)}
                />
                <TextInput label="Year Established" type="number" required value={yearEstablished} onChange={(e) => setYearEstablished(e.target.value)} />
                <TextInput label="Region" required value={region} onChange={(e) => setRegion(e.target.value)} />
                <TextInput label="City" required value={city} onChange={(e) => setCity(e.target.value)} />
                <div className="sm:col-span-2">
                  <TextInput label="Business Address" required value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} />
                </div>
                <TextInput label="Business Email" type="email" required value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} />
                <TextInput label="Business Phone (+251)" required placeholder="+251911223344" value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} />
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4 rounded-xl border border-border bg-page/60 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextInput label="Professional / Business License Number" required value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
                  <TextInput label="License Issuing Authority" required placeholder="e.g. Ministry of Trade / NBE" value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} />
                  <TextInput label="License Issue Date" type="date" required value={licenseIssueDate} onChange={(e) => setLicenseIssueDate(e.target.value)} />
                  <TextInput label="License Expiry Date" type="date" required value={licenseExpiryDate} onChange={(e) => setLicenseExpiryDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-navy/80">
                    Assessment Service Categories *
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {SCOPES.map((s) => (
                      <CheckboxField
                        key={s.value}
                        label={s.label}
                        checked={specializations.includes(s.value)}
                        onChange={(checked) => toggleScope(s.value, checked)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="grid gap-3 rounded-xl border border-border bg-page/60 p-4 sm:grid-cols-2">
                <TextInput label="Representative Full Name" required value={repFullName} onChange={(e) => setRepFullName(e.target.value)} />
                <TextInput label="Position in the Firm" required placeholder="Managing Partner / Lead Assessor" value={repPosition} onChange={(e) => setRepPosition(e.target.value)} />
                <TextInput label="Representative Email" type="email" required value={repEmail} onChange={(e) => setRepEmail(e.target.value)} />
                <TextInput label="Ethiopian Phone Number (+251)" required placeholder="+251911223344" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} />
                <div className="sm:col-span-2 pt-1">
                  <CheckboxField
                    label="I confirm I am authorized to represent this firm and submit this application for platform verification."
                    checked={repAuthorized}
                    onChange={setRepAuthorized}
                  />
                </div>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
                {DOC_SLOTS.map((slot) => {
                  const uploaded = docsByType[slot.docType];
                  return (
                    <div
                      key={slot.docType}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-midnight">
                          {slot.label} {slot.required ? <span className="text-danger">*</span> : null}
                        </p>
                        <p className="text-navy/60">
                          {uploaded ? `Attached: ${uploaded.fileName}` : "PDF, JPG, or PNG (max 8 MB)"}
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,application/pdf"
                        onChange={(e) => void handleFileSelect(slot.docType, e.target.files?.[0] ?? null)}
                      />
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {step > 1 ? (
                  <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                    Previous
                  </Button>
                ) : null}
                {step < 4 ? (
                  <Button type="button" variant="primary" onClick={() => setStep((s) => s + 1)}>
                    Next Step
                  </Button>
                ) : null}
              </div>
              {step === 4 ? (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    loading={submitting}
                    onClick={() => void handleSubmit(true)}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    loading={submitting}
                    onClick={() => void handleSubmit(false)}
                  >
                    Submit Application
                  </Button>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </AuthPageShell>
  );
}
