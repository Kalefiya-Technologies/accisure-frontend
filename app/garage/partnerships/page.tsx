"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertBanner,
  Button,
  PageHeader,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  applyGaragePartnership,
  downloadGaragePartnershipDocument,
  formatEnumLabel,
  listGarageInsurers,
  resubmitGaragePartnership,
  triggerBlobDownload,
  uploadGaragePartnershipDocument,
  type NestInsurerPartnershipOption,
} from "@/app/lib/garages-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  readGarageSupplier,
  subscribeWorkflow,
  syncGarageSupplierFromServer,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function uniqueLocationLabel(city?: string | null, region?: string | null): string {
  const parts: string[] = [];
  for (const raw of [city, region]) {
    const clean = raw?.trim();
    if (!clean) continue;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  }
  return parts.join(", ") || "Ethiopia";
}

function partnershipStatusLabel(status: string): string {
  switch (status) {
    case "NEEDS_CORRECTION":
      return "Needs changes";
    case "NOT_APPLIED":
      return "Draft";
    case "UNDER_REVIEW":
      return "Under review";
    case "PENDING":
      return "Pending";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    case "SUSPENDED":
      return "Suspended";
    case "EXPIRED":
      return "Expired";
    default:
      return formatEnumLabel(status);
  }
}

function nextStepMessage(status: string, hasExpiredOrMissing: boolean): string {
  if (hasExpiredOrMissing && (status === "PENDING" || status === "UNDER_REVIEW" || status === "NEEDS_CORRECTION")) {
    return "Action required: renew or upload missing/expired documents before the insurer can approve your application.";
  }
  switch (status) {
    case "PENDING":
      return "What happens next: Waiting for the insurer's review.";
    case "UNDER_REVIEW":
      return "What happens next: The insurer is currently reviewing your business profile and documents.";
    case "NEEDS_CORRECTION":
      return "What happens next: Upload the requested changes and resubmit for review.";
    case "APPROVED":
      return "What happens next: Accredited for this insurer. You can receive eligible tender invitations.";
    case "REJECTED":
      return "What happens next: Review the reason above and re-apply after addressing any issues.";
    case "SUSPENDED":
      return "What happens next: Suspended — renew your expired licence or contact this insurer.";
    default:
      return "What happens next: Submit your application for independent insurer review.";
  }
}

export default function GaragePartnershipsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canApply = hasPermission("garage:partnership:apply");
  const supplier = useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
  const [rows, setRows] = useState<NestInsurerPartnershipOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [docTypes, setDocTypes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setRows(await listGarageInsurers());
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void syncGarageSupplierFromServer();
    void listGarageInsurers()
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((caught) => {
        if (active) setError(nestErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function onApply(insurerId: string) {
    setBusyId(insurerId);
    try {
      await applyGaragePartnership({
        insurerId,
        note: (notes[insurerId] ?? "").trim() || undefined,
      });
      setNotes((prev) => ({ ...prev, [insurerId]: "" }));
      await refresh();
      showToast({
        type: "success",
        title: "Application submitted",
        message: "Sent independently to this insurance company for review.",
      });
    } catch (caught) {
      showToast({ type: "error", title: "Could not apply", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onResubmit(garageId: string, insurerId: string) {
    setBusyId(insurerId);
    try {
      await resubmitGaragePartnership(garageId, (notes[insurerId] ?? "").trim());
      setNotes((prev) => ({ ...prev, [insurerId]: "" }));
      await refresh();
      showToast({
        type: "success",
        title: "Application resubmitted",
        message: "Updated submission sent back to the insurer.",
      });
    } catch (caught) {
      showToast({ type: "error", title: "Could not resubmit", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onUploadAdditionalDoc(garageId: string, insurerId: string) {
    const file = files[insurerId];
    if (!file) return;
    setBusyId(insurerId);
    try {
      await uploadGaragePartnershipDocument(
        garageId,
        file,
        (docTypes[insurerId] ?? "OTHER").trim() || "OTHER"
      );
      setFiles((prev) => ({ ...prev, [insurerId]: null }));
      await refresh();
      showToast({ type: "success", title: "Document attached", message: file.name });
    } catch (caught) {
      showToast({ type: "error", title: "Upload failed", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onDownload(docId: string, fileName: string) {
    try {
      const blob = await downloadGaragePartnershipDocument(docId);
      triggerBlobDownload(blob, fileName);
    } catch (caught) {
      showToast({ type: "error", title: "Download failed", message: nestErrorMessage(caught) });
    }
  }

  return (
    <GarageGuard requiredPermission="garage:view" breadcrumbs={[{ label: "Insurance Partnerships" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Insurance Partnerships & Accreditation"
          description="Apply independently to insurance companies. Approval by one insurer never automatically approves your garage for another."
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        {loading ? (
          <p className={`${panel} p-5 text-sm text-navy/65`}>Loading insurance companies...</p>
        ) : rows.length === 0 ? (
          <p className={`${panel} p-5 text-sm text-navy/65`}>
            No active insurance companies are currently listed.
          </p>
        ) : (
          <div className="space-y-4">
            {rows.map((insurer) => {
              const canSubmitNew =
                insurer.partnershipStatus === "NOT_APPLIED" ||
                insurer.partnershipStatus === "REJECTED" ||
                insurer.partnershipStatus === "EXPIRED";
              const expiredOrMissingDocs: string[] = [];
              const activeDocs = (supplier?.documents ?? []).filter((d) => d.active !== false);
              for (const requiredType of [
                "COMMERCIAL_REGISTRATION",
                "TRADE_LICENCE",
                "TIN_CERTIFICATE",
              ]) {
                const match = activeDocs.find((d) => d.docType === requiredType);
                if (!match) {
                  expiredOrMissingDocs.push(`${formatEnumLabel(requiredType)} (Missing)`);
                } else if (
                  match.verificationStatus === "EXPIRED" ||
                  match.validationStatus === "EXPIRED"
                ) {
                  expiredOrMissingDocs.push(`${formatEnumLabel(requiredType)} (Expired)`);
                }
              }
              const sentDate =
                insurer.appliedAt ||
                insurer.history.find((h) => h.at)?.at ||
                null;
              const nextOtherInsurer = rows.find(
                (other) =>
                  other.insurerId !== insurer.insurerId &&
                  other.partnershipStatus === "NOT_APPLIED",
              );
              return (
                <section
                  id={`insurer-${insurer.insurerId}`}
                  key={insurer.insurerId}
                  className={`${panel} space-y-3 p-5`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-navy">{insurer.legalName}</h2>
                      <p className="text-xs text-navy/65">
                        {uniqueLocationLabel(insurer.city, insurer.region)}
                        {insurer.applicationReference ? ` · Ref: ${insurer.applicationReference}` : ""}
                        {sentDate ? ` · Sent: ${new Date(sentDate).toLocaleDateString()}` : ""}
                        {insurer.accreditationValidUntil
                          ? ` · Accredited until ${insurer.accreditationValidUntil}`
                          : ""}
                      </p>
                      <p className="text-xs text-navy/75">
                        {nextStepMessage(insurer.partnershipStatus, expiredOrMissingDocs.length > 0)}
                      </p>
                      {insurer.approvedServiceCategories ? (
                        <p className="text-xs text-navy/70">
                          Approved services: {insurer.approvedServiceCategories}
                        </p>
                      ) : null}
                      {insurer.decisionReason &&
                      (insurer.partnershipStatus === "REJECTED" ||
                        insurer.partnershipStatus === "NEEDS_CORRECTION" ||
                        insurer.partnershipStatus === "SUSPENDED") ? (
                        <p className="text-xs font-medium text-error">
                          Reason: {insurer.decisionReason}
                        </p>
                      ) : insurer.decisionReason ? (
                        <p className="text-xs text-navy/70">
                          Decision note: {insurer.decisionReason}
                        </p>
                      ) : null}
                      {insurer.partnershipAgreementNote ? (
                        <p className="text-xs text-navy/70">
                          Agreement: {insurer.partnershipAgreementNote}
                        </p>
                      ) : null}
                      {insurer.requestedDocTypes.length > 0 ? (
                        <p className="text-xs font-medium text-warning">
                          Requested documents: {insurer.requestedDocTypes.join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge status={partnershipStatusLabel(insurer.partnershipStatus)} showDot />
                  </div>

                  {expiredOrMissingDocs.length > 0 && insurer.partnershipStatus !== "REJECTED" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-error/30 bg-error/5 px-3 py-2 text-xs">
                      <p className="font-medium text-error">
                        Missing or expired documents: {expiredOrMissingDocs.join(", ")}
                      </p>
                      <Link
                        href="/garage/profile"
                        className="inline-flex shrink-0 items-center rounded-md bg-navy px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                      >
                        Fix now
                      </Link>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                    {nextOtherInsurer ? (
                      <a
                        href={`#insurer-${nextOtherInsurer.insurerId}`}
                        className="inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-navy hover:bg-mist"
                      >
                        Apply to another insurer
                      </a>
                    ) : null}
                    {insurer.partnershipStatus === "PENDING" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          showToast({
                            type: "info",
                            title: "Withdraw request",
                            message:
                              "To withdraw this pending application, contact the insurer or wait for the insurer to close the review.",
                          })
                        }
                      >
                        Withdraw
                      </Button>
                    ) : null}
                  </div>

                  {insurer.documents.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {insurer.documents.map((doc) => (
                        <Button
                          key={doc.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void onDownload(doc.id, doc.fileName)}
                        >
                          {doc.docType}: {doc.fileName}
                        </Button>
                      ))}
                    </div>
                  ) : null}

                  {canApply && canSubmitNew ? (
                    <div className="flex flex-wrap items-end gap-2 border-t border-navy/10 pt-3">
                      <div className="min-w-[240px] flex-1">
                        <TextInput
                          label="Application note / capabilities summary"
                          value={notes[insurer.insurerId] ?? ""}
                          onChange={(event) =>
                            setNotes((prev) => ({
                              ...prev,
                              [insurer.insurerId]: event.target.value,
                            }))
                          }
                          placeholder="Workshop bays, certifications, service area..."
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        loading={busyId === insurer.insurerId}
                        onClick={() => void onApply(insurer.insurerId)}
                      >
                        {insurer.partnershipStatus === "NOT_APPLIED"
                          ? "Apply for accreditation"
                          : "Re-apply"}
                      </Button>
                    </div>
                  ) : null}

                  {canApply && insurer.garageId && insurer.partnershipStatus === "NEEDS_CORRECTION" ? (
                    <div className="grid gap-3 border-t border-navy/10 pt-3 sm:grid-cols-3 sm:items-end">
                      <TextInput
                        label="Additional doc label"
                        value={docTypes[insurer.insurerId] ?? ""}
                        onChange={(event) =>
                          setDocTypes((prev) => ({
                            ...prev,
                            [insurer.insurerId]: event.target.value,
                          }))
                        }
                        placeholder="e.g. WORKSHOP_PHOTO"
                      />
                      <label className="block space-y-1 text-xs font-medium text-navy">
                        <span>Upload requested document</span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(event) =>
                            setFiles((prev) => ({
                              ...prev,
                              [insurer.insurerId]: event.target.files?.[0] ?? null,
                            }))
                          }
                          className="block w-full text-xs text-navy/75"
                        />
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={busyId === insurer.insurerId}
                        onClick={() =>
                          void onUploadAdditionalDoc(insurer.garageId!, insurer.insurerId)
                        }
                      >
                        Upload document
                      </Button>
                      <div className="sm:col-span-2">
                        <TextInput
                          label="Response note"
                          value={notes[insurer.insurerId] ?? ""}
                          onChange={(event) =>
                            setNotes((prev) => ({
                              ...prev,
                              [insurer.insurerId]: event.target.value,
                            }))
                          }
                          placeholder="Describe the updated documents or corrections..."
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        loading={busyId === insurer.insurerId}
                        onClick={() => void onResubmit(insurer.garageId!, insurer.insurerId)}
                      >
                        Resubmit application
                      </Button>
                    </div>
                  ) : null}

                  {insurer.history.length > 0 ? (
                    <details className="text-xs text-navy/65">
                      <summary className="cursor-pointer font-semibold text-navy/80">
                        Review history ({insurer.history.length})
                      </summary>
                      <ul className="mt-2 space-y-1 pl-3">
                        {insurer.history.map((entry, idx) => (
                          <li key={idx}>
                            {entry.at ? new Date(entry.at).toLocaleString() : ""} —{" "}
                            <strong>{formatEnumLabel(entry.action || entry.status)}</strong>
                            {entry.note ? `: ${entry.note}` : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </GarageGuard>
  );
}
