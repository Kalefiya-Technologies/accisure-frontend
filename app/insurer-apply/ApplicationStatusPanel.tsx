"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  FileUp,
  X,
} from "lucide-react";
import {
  AlertBanner,
  Button,
  FileUpload,
  StatusBadge,
  TextArea,
  TextInput,
  type UploadedFileItem,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import type {
  ApplicationDocumentType,
  InsurerApplication,
  InsurerApplicationStatus,
  Invitation,
} from "@/app/lib/platform-onboarding-types";

const PROCESS_STEPS = [
  "Submit Application",
  "Administrative Review",
  "Document Verification",
  "Company Approval",
  "Workspace Creation",
  "Account Activation",
  "Start Operations",
] as const;

const STATUS_TIMELINE: Array<{
  key: string;
  label: string;
  match: InsurerApplicationStatus[];
}> = [
  { key: "submitted", label: "Submitted", match: ["Submitted", "Under Review", "Additional Documents Requested", "Approved", "Rejected"] },
  { key: "review", label: "Under Review", match: ["Under Review", "Additional Documents Requested", "Approved", "Rejected"] },
  { key: "docs", label: "Additional Documents Requested", match: ["Additional Documents Requested"] },
  { key: "compliance", label: "Compliance Verification", match: ["Under Review", "Approved"] },
  { key: "approved", label: "Approved", match: ["Approved"] },
  { key: "activation", label: "Workspace Activation", match: ["Approved"] },
];

const REQUIRED_DOC_LABELS: ApplicationDocumentType[] = [
  "Company Registration",
  "Insurance Licence",
  "Insurance Authorization",
  "Additional Document",
];

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function timelineState(
  status: InsurerApplicationStatus,
  stepKey: string
): "done" | "current" | "todo" | "hidden" {
  if (stepKey === "docs") {
    if (status === "Additional Documents Requested") return "current";
    if (status === "Approved") return "done";
    if (status === "Rejected") return "hidden";
    return "todo";
  }
  if (stepKey === "compliance") {
    if (status === "Under Review") return "current";
    if (status === "Approved") return "done";
    if (status === "Additional Documents Requested") return "todo";
    if (status === "Rejected") return "hidden";
    return "todo";
  }
  if (stepKey === "submitted") return "done";
  if (stepKey === "review") {
    if (status === "Submitted") return "current";
    return "done";
  }
  if (stepKey === "approved") {
    if (status === "Approved") return "done";
    if (status === "Rejected") return "hidden";
    return "todo";
  }
  if (stepKey === "activation") {
    if (status === "Approved") return "current";
    return "todo";
  }
  return "todo";
}

function currentStageLabel(status: InsurerApplicationStatus): string {
  switch (status) {
    case "Submitted":
      return "Administrative Review";
    case "Under Review":
      return "Compliance Verification";
    case "Additional Documents Requested":
      return "Additional Documents Requested";
    case "Approved":
      return "Workspace Activation";
    case "Rejected":
      return "Application Closed";
    default:
      return status;
  }
}

export function ApplicationProcessSidebar() {
  return (
    <aside className={`p-5 sm:p-6 ${panel}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
        Application process
      </p>
      <ol className="mt-4 space-y-3">
        {PROCESS_STEPS.map((step, index) => (
          <li key={step} className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-navy text-[11px] font-bold text-gold">
              {index + 1}
            </span>
            <span className="pt-1 text-sm font-semibold text-navy">{step}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export interface ApplicationStatusPanelProps {
  lookupId: string;
  lookupEmail: string;
  onLookupIdChange: (value: string) => void;
  onLookupEmailChange: (value: string) => void;
  matchedApp: InsurerApplication | null;
  matchedInvitation: Invitation | null;
  extraFiles: UploadedFileItem[];
  onExtraFilesChange: (files: UploadedFileItem[]) => void;
  extraDocType: ApplicationDocumentType;
  onExtraDocTypeChange: (value: ApplicationDocumentType) => void;
  extraNote: string;
  onExtraNoteChange: (value: string) => void;
  extraError: string | null;
  onUploadAdditional: (event: React.FormEvent) => void;
}

export function ApplicationStatusPanel({
  lookupId,
  lookupEmail,
  onLookupIdChange,
  onLookupEmailChange,
  matchedApp,
  matchedInvitation,
  extraFiles,
  onExtraFilesChange,
  extraDocType,
  onExtraDocTypeChange,
  extraNote,
  onExtraNoteChange,
  extraError,
  onUploadAdditional,
}: ApplicationStatusPanelProps) {
  const requestedDocs = matchedApp?.requestedDocTypes ?? [];

  return (
    <div className="space-y-5">
      <div className={`space-y-4 p-5 sm:p-6 ${panel}`}>
        <div>
          <h2 className="font-display text-2xl tracking-tight text-navy">
            Track Your Application Status
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-navy/70">
            Enter your application reference number and registered email address
            to track approval progress, upload requested documents, and activate
            your workspace after approval.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <TextInput
              label="Application Reference ID"
              value={lookupId}
              onChange={(e) => onLookupIdChange(e.target.value)}
              placeholder=""
            />
            <p className="text-xs text-navy/55">
              Example: <span className="font-mono text-navy/75">APP-ETH-2026-00124</span>
              {" "}or{" "}
              <span className="font-mono text-navy/75">IAR-2026-00057</span>
            </p>
          </div>
          <TextInput
            label="Registered Contact Email"
            type="email"
            value={lookupEmail}
            onChange={(e) => onLookupEmailChange(e.target.value)}
            placeholder=""
          />
        </div>

        {!matchedApp ? (
          <AlertBanner
            type="info"
            message="Enter your Application ID and matching contact email to check status or upload requested documents."
          />
        ) : null}
      </div>

      {matchedApp ? (
        <>
          <section className={`space-y-4 p-5 sm:p-6 ${panel}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
                  Application information
                </p>
                <h3 className="mt-1 font-display text-xl text-navy">
                  {matchedApp.companyName}
                </h3>
              </div>
              <StatusBadge status={matchedApp.status} showDot />
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <InfoItem label="Company" value={matchedApp.companyName} />
              <InfoItem label="Submitted" value={formatDate(matchedApp.submittedAt)} />
              <InfoItem label="Current Status" value={matchedApp.status} />
              <InfoItem label="Current Stage" value={currentStageLabel(matchedApp.status)} />
              <InfoItem
                label="Assigned Reviewer"
                value={matchedApp.decidedByName ?? "Compliance Team"}
              />
              <InfoItem label="Reference" value={matchedApp.id} />
            </dl>
          </section>

          <section className={`p-5 sm:p-6 ${panel}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
              Application status
            </p>
            <ol className="mt-4 space-y-3">
              {STATUS_TIMELINE.map((step) => {
                const state = timelineState(matchedApp.status, step.key);
                if (state === "hidden") return null;
                return (
                  <li key={step.key} className="flex items-center gap-3">
                    <TimelineIcon state={state} />
                    <span
                      className={`text-sm font-semibold ${
                        state === "todo" ? "text-navy/45" : "text-navy"
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
              {matchedApp.status === "Rejected" ? (
                <li className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-error/15 text-error">
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-error">Rejected</span>
                </li>
              ) : null}
            </ol>
          </section>

          {matchedApp.status === "Additional Documents Requested" ? (
            <section className={`space-y-4 p-5 sm:p-6 ${panel}`}>
              <div>
                <h3 className="text-base font-bold text-navy">
                  Additional Documents Required
                </h3>
                {matchedApp.lastAdminRequestNote ? (
                  <p className="mt-1 text-sm text-navy/70">
                    {matchedApp.lastAdminRequestNote}
                  </p>
                ) : null}
              </div>

              <ul className="space-y-2">
                {REQUIRED_DOC_LABELS.map((docType) => {
                  const needed = requestedDocs.includes(docType);
                  return (
                    <li
                      key={docType}
                      className="flex items-center gap-2 rounded-md border border-navy/10 bg-page px-3 py-2 text-sm"
                    >
                      {needed ? (
                        <X className="h-4 w-4 text-error" aria-hidden="true" />
                      ) : (
                        <Check className="h-4 w-4 text-success" aria-hidden="true" />
                      )}
                      <span className={needed ? "font-semibold text-navy" : "text-navy/60"}>
                        {docType}
                      </span>
                      <span className="ml-auto text-xs text-navy/50">
                        {needed ? "Required" : "On file"}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <form onSubmit={onUploadAdditional} className="space-y-4">
                {extraError ? <AlertBanner type="error" message={extraError} /> : null}
                <FileUpload
                  label="Upload Requested Documents"
                  helperText="Drag and drop files here, or click to browse (PDF, PNG, JPG)."
                  files={extraFiles}
                  onChange={onExtraFilesChange}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium text-midnight">
                    <span>Document Category</span>
                    <select
                      value={extraDocType}
                      onChange={(e) =>
                        onExtraDocTypeChange(e.target.value as ApplicationDocumentType)
                      }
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
                    onChange={(e) => onExtraNoteChange(e.target.value)}
                    placeholder=""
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
            </section>
          ) : null}

          {matchedApp.status === "Approved" ? (
            <section className={`space-y-4 p-5 sm:p-6 ${panel}`}>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 text-success" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-navy">Application Approved</h3>
                  <p className="mt-1 text-sm text-navy/70">
                    {matchedApp.decisionReason ??
                      "Your company has been approved for an AcciSure workspace."}
                  </p>
                </div>
              </div>
              <ul className="space-y-2 text-sm text-navy/80">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  Workspace Created
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  Invitation Email Sent
                </li>
                {matchedInvitation ? (
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-success" aria-hidden="true" />
                    Invitation {matchedInvitation.status}
                    {matchedInvitation.id ? ` (${matchedInvitation.id})` : ""}
                  </li>
                ) : null}
              </ul>
              <Link href="/invite/accept">
                <Button variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Activate Workspace
                </Button>
              </Link>
            </section>
          ) : null}

          {matchedApp.status === "Rejected" && matchedApp.decisionReason ? (
            <AlertBanner
              type="error"
              title="Application Rejected"
              message={matchedApp.decisionReason}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-navy/10 bg-page px-3 py-2.5">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-navy/50">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-navy">{value}</dd>
    </div>
  );
}

function TimelineIcon({ state }: { state: "done" | "current" | "todo" }) {
  if (state === "done") {
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-success">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy text-gold">
        <Circle className="h-3 w-3 fill-current" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-navy/20 text-navy/35">
      <Circle className="h-3 w-3" aria-hidden="true" />
    </span>
  );
}
