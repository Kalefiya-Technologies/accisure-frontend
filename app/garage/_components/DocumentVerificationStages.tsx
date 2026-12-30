"use client";

import { StatusBadge } from "@/app/components/ui";
import { formatEnumLabel, type NestSupplierDocument } from "@/app/lib/garages-api";

function resolveOverallOutcome(doc: NestSupplierDocument): {
  label: "Verified" | "Needs Correction" | "Manual Review" | "Rejected";
  detail: string;
} {
  if (doc.verificationStatus === "VERIFIED") {
    return {
      label: "Verified",
      detail: "Information passed checks and required official verification.",
    };
  }
  if (doc.verificationStatus === "REJECTED") {
    return {
      label: "Rejected",
      detail: doc.verificationNote || "Document rejected during review.",
    };
  }
  if (
    doc.verificationStatus === "NEEDS_CORRECTION" ||
    doc.verificationStatus === "EXPIRED"
  ) {
    return {
      label: "Needs Correction",
      detail:
        doc.verificationStatus === "EXPIRED"
          ? "Expired document or licence date. Upload a current renewal."
          : "Missing, unreadable, or incorrect information. Upload a clear replacement.",
    };
  }
  if (doc.verificationResult === "MANUAL_REVIEW_LOW_CONFIDENCE") {
    return {
      label: "Manual Review",
      detail: "Low reading confidence detected; routed for human review.",
    };
  }
  if (doc.verificationResult === "MANUAL_REVIEW_READING_FAILED") {
    return {
      label: "Manual Review",
      detail: "Automated document reading failed; routed for human review.",
    };
  }
  return {
    label: "Manual Review",
    detail:
      doc.validationStatus === "MISMATCH"
        ? "Conflicting information between uploaded certificates and your business profile."
        : doc.validationStatus === "MATCH"
          ? "Information matches; awaiting official registry or insurer verification."
          : "Uncertain or unreadable scan; routed for human review.",
  };
}

function readingStatusLabel(status: string | undefined): string {
  switch (status) {
    case "COMPLETED":
      return "Completed";
    case "FAILED":
      return "Failed";
    case "UNAVAILABLE":
      return "Unavailable";
    case "UNSUPPORTED_FORMAT":
      return "Unsupported Format";
    default:
      return "Not Run";
  }
}

export function DocumentVerificationStages({ doc }: { doc: NestSupplierDocument }) {
  const findings = doc.validationFindings ?? [];
  const extracted = doc.ocrExtractedData;
  const history = doc.verificationHistory ?? [];
  const hasExtracted =
    doc.ocrStatus === "COMPLETED" &&
    extracted &&
    (extracted.documentType ||
      extracted.legalBusinessName ||
      extracted.tinNumber ||
      extracted.commercialRegistrationNumber ||
      extracted.licenceNumber ||
      extracted.expiryDate ||
      extracted.rawTextSummary);
  const outcome = resolveOverallOutcome(doc);

  return (
    <div className="mt-2 space-y-2 rounded-lg bg-page/70 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 pb-2">
        <div>
          <span className="font-semibold text-navy">Verification result: </span>
          <span className="text-navy/70">{outcome.detail}</span>
        </div>
        <StatusBadge status={outcome.label} showDot />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.08em] text-navy/55">
            1. AI Document Reading
          </p>
          <StatusBadge status={readingStatusLabel(doc.ocrStatus)} showDot />
          {doc.ocrStatus === "FAILED" || doc.ocrStatus === "UNAVAILABLE" || doc.ocrStatus === "UNSUPPORTED_FORMAT" ? (
            <p className="font-medium text-error">
              {doc.ocrError ||
                (doc.ocrStatus === "UNSUPPORTED_FORMAT"
                  ? "This file format could not be read automatically. Routed for manual review."
                  : "Document reading could not complete. Routed for manual review.")}
            </p>
          ) : null}
          {hasExtracted ? (
            <ul className="space-y-0.5 text-navy/75">
              {extracted?.documentType ? (
                <li>Type: {extracted.documentType}</li>
              ) : null}
              {extracted?.legalBusinessName ? (
                <li>Name: {extracted.legalBusinessName}</li>
              ) : null}
              {extracted?.licenceNumber ? (
                <li>Licence: {extracted.licenceNumber}</li>
              ) : null}
              {extracted?.tinNumber ? <li>TIN: {extracted.tinNumber}</li> : null}
              {extracted?.commercialRegistrationNumber ? (
                <li>CR: {extracted.commercialRegistrationNumber}</li>
              ) : null}
              {extracted?.expiryDate ? <li>Expiry: {extracted.expiryDate}</li> : null}
              {extracted?.confidence ? (
                <li
                  className={
                    Number(extracted.confidence) < 70
                      ? "font-medium text-warning"
                      : "text-navy/55"
                  }
                >
                  Reading confidence: {extracted.confidence}%
                  {Number(extracted.confidence) < 70 ? " (manual review)" : ""}
                </li>
              ) : null}
            </ul>
          ) : doc.ocrStatus === "NOT_RUN" ? (
            <p className="text-navy/60">Supports PDF, scanned PDF, JPG, and PNG.</p>
          ) : null}
          <p className="text-[11px] text-navy/50">
            Automated reading extracts text only and does not prove document authenticity.
          </p>
        </div>

        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.08em] text-navy/55">
            2. Business Information Matching
          </p>
          <StatusBadge status={formatEnumLabel(doc.validationStatus ?? "NOT_RUN")} showDot />
          {findings.length > 0 ? (
            <ul className="space-y-0.5 text-navy/75">
              {findings.map((finding, idx) => (
                <li
                  key={`${finding.field}-${idx}`}
                  className={
                    finding.result === "MISMATCH" || finding.result === "EXPIRED"
                      ? "font-medium text-error"
                      : finding.result === "MISSING"
                        ? "font-medium text-warning"
                        : "text-navy/75"
                  }
                >
                  {finding.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-navy/60">
              Compares TIN, business name, registration number, licence number, and expiry date against your profile and other certificates.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.08em] text-navy/55">
            3. Official Verification
          </p>
          <StatusBadge
            status={formatEnumLabel(doc.officialVerificationStatus ?? "NOT_CONFIGURED")}
            showDot
          />
          <p className="text-navy/60">
            Source:{" "}
            {doc.officialVerificationSource === "NONE" || !doc.officialVerificationSource
              ? "Not configured"
              : formatEnumLabel(doc.officialVerificationSource)}
          </p>
          {doc.officialVerificationStatus === "NOT_CONFIGURED" ? (
            <p className="text-navy/65">
              No authorized government registry integration is configured. Insurers review authenticity manually.
            </p>
          ) : null}
          {doc.verificationNote ? (
            <p className="text-navy/75">Reviewer note: {doc.verificationNote}</p>
          ) : null}
        </div>
      </div>

      {history.length > 0 ? (
        <details className="border-t border-navy/10 pt-2">
          <summary className="cursor-pointer font-medium text-navy/70 hover:text-navy">
            Verification history ({history.length})
          </summary>
          <ul className="mt-1.5 space-y-1 text-[11px] text-navy/65">
            {[...history].reverse().map((entry, idx) => (
              <li key={`${entry.at ?? idx}-${idx}`} className="flex flex-wrap gap-x-2">
                <span className="font-medium text-navy/80">
                  {entry.action ? formatEnumLabel(entry.action) : "Check"}
                </span>
                {entry.at ? (
                  <span>{new Date(entry.at).toLocaleString()}</span>
                ) : null}
                {entry.verificationStatus ? (
                  <span>· Result: {formatEnumLabel(entry.verificationStatus)}</span>
                ) : null}
                {entry.error ? (
                  <span className="text-error">· Error: {entry.error}</span>
                ) : null}
                {entry.note ? <span>· {entry.note}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
