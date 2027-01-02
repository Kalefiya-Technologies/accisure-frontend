"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  nestCheckAssessorApplicationStatus,
  nestResubmitAssessorApplication,
  publicErrorMessage,
  type AssessorApplicationDocUpload,
  type AssessorApplicationStatusResponse,
} from "@/app/lib/public-api";

export default function CheckAssessorApplicationStatusPage() {
  const { showToast } = useToast();
  const [referenceNumber, setReferenceNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [application, setApplication] =
    useState<AssessorApplicationStatusResponse | null>(null);

  const [newExpiryDate, setNewExpiryDate] = useState("");
  const [extraFile, setExtraFile] = useState<File | null>(null);
  const [extraDocType, setExtraDocType] =
    useState<AssessorApplicationDocUpload["docType"]>("PROFESSIONAL_LICENSE");
  const [resubmitting, setResubmitting] = useState(false);

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await nestCheckAssessorApplicationStatus(
        referenceNumber,
        email
      );
      setApplication(result);
    } catch (caught) {
      setApplication(null);
      setError(publicErrorMessage(caught, "Unable to find that application."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!application) return;
    setError(null);
    setResubmitting(true);
    try {
      const documents: AssessorApplicationDocUpload[] = [];
      if (extraFile) {
        const fileBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve(typeof reader.result === "string" ? reader.result : "");
          reader.onerror = () => reject(new Error("Unable to read file."));
          reader.readAsDataURL(extraFile);
        });
        documents.push({
          docType: extraDocType,
          fileName: extraFile.name,
          mimeType:
            extraFile.type === "image/png"
              ? "image/png"
              : extraFile.type === "application/pdf"
                ? "application/pdf"
                : "image/jpeg",
          fileBase64,
        });
      }
      const updated = await nestResubmitAssessorApplication(
        application.referenceNumber,
        {
          email: email.trim(),
          ...(newExpiryDate ? { licenseExpiryDate: newExpiryDate } : {}),
          ...(documents.length ? { documents } : {}),
        }
      );
      setApplication(updated);
      setExtraFile(null);
      showToast({
        type: "success",
        title: "Application resubmitted",
        message: `${updated.referenceNumber} is now SUBMITTED for review.`,
      });
    } catch (caught) {
      setError(publicErrorMessage(caught, "Unable to resubmit application."));
    } finally {
      setResubmitting(false);
    }
  }

  return (
    <AuthPageShell
      maxWidth="md"
      backHref="/assessor/login"
      backLabel="Back to Assessor Sign In"
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            External Independent Assessor Portal
          </p>
          <h1 className="font-display text-2xl text-navy">
            Check Application Status
          </h1>
          <p className="text-sm text-navy/65">
            Enter your application reference number and firm/representative email.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <form onSubmit={handleLookup} className="grid gap-3 sm:grid-cols-2">
          <TextInput
            label="Application Reference"
            required
            placeholder="ASF-2027-XXXXXX"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
          />
          <TextInput
            label="Business or Representative Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" loading={loading}>
              Check Status
            </Button>
          </div>
        </form>

        {application ? (
          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-midnight">
                  {application.legalCompanyName}
                </p>
                <p className="font-mono text-xs text-navy/65">
                  {application.referenceNumber} · License {application.licenseNumber}
                </p>
              </div>
              <StatusBadge status={application.status} showDot />
            </div>

            <p className="text-xs text-navy/75">
              License expiry: {formatDisplayDate(application.licenseExpiryDate.slice(0, 10))}
              {application.isLicenseExpired ? " (Expired)" : ""}
            </p>

            {application.reviewNotes ? (
              <AlertBanner
                type="info"
                message={`Administrator notes: ${application.reviewNotes}`}
              />
            ) : null}
            {application.rejectionReason ? (
              <AlertBanner
                type="error"
                message={`Rejection reason: ${application.rejectionReason}`}
              />
            ) : null}

            {application.status === "APPROVED" ? (
              <p className="text-xs text-success">
                Your firm is approved. Sign in on the{" "}
                <Link href="/assessor/login" className="font-semibold underline">
                  Assessor Portal
                </Link>{" "}
                and invite individual assessors under Firm Staff.
              </p>
            ) : null}

            {application.status === "ADDITIONAL_INFO_REQUIRED" ||
            application.status === "DRAFT" ? (
              <form
                onSubmit={handleResubmit}
                className="space-y-3 border-t border-border pt-3"
              >
                <p className="text-xs font-semibold text-navy">
                  Upload additional or renewed documents &amp; resubmit
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={extraDocType}
                    onChange={(e) =>
                      setExtraDocType(
                        e.target.value as AssessorApplicationDocUpload["docType"]
                      )
                    }
                    className="rounded-lg border border-border bg-white px-3 py-2 text-xs"
                  >
                    <option value="PROFESSIONAL_LICENSE">Professional License</option>
                    <option value="BUSINESS_REGISTRATION">Business Registration</option>
                    <option value="TIN_CERTIFICATE">TIN Certificate</option>
                    <option value="REPRESENTATIVE_ID">Representative ID</option>
                    <option value="QUALIFICATION_CERTIFICATE">Qualification Certificate</option>
                  </select>
                  <TextInput
                    label="Updated License Expiry (optional)"
                    type="date"
                    value={newExpiryDate}
                    onChange={(e) => setNewExpiryDate(e.target.value)}
                  />
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setExtraFile(e.target.files?.[0] ?? null)}
                  className="text-xs"
                />
                <div>
                  <Button type="submit" size="sm" loading={resubmitting}>
                    Resubmit Application
                  </Button>
                </div>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </AuthPageShell>
  );
}
