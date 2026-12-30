"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  cancelCompanyAssessorAssignment,
  downloadCompanyAssessorAttachmentBlob,
  getCompanyAssessorAssignment,
  reviewCompanyAssessorAssignment,
  scopeLabel,
  statusLabel,
  type ExternalAssessmentRecord,
} from "@/app/lib/assessor-api";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-navy/60">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-midnight">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function CompanyAssessorDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canInstruct = hasPermission("assessor:instruct");

  const [record, setRecord] = useState<ExternalAssessmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [reviewNote, setReviewNote] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setRecord(await getCompanyAssessorAssignment(id));
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleReview(decision: "ACCEPT" | "REQUEST_CLARIFICATION") {
    if (!record) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await reviewCompanyAssessorAssignment(
        record.id,
        decision,
        reviewNote
      );
      setRecord(updated);
      setReviewNote("");
      showToast({
        type: "success",
        title:
          decision === "ACCEPT"
            ? "Report accepted"
            : "Clarification requested",
        message: updated.referenceNumber,
      });
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!record) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await cancelCompanyAssessorAssignment(
        record.id,
        cancelReason
      );
      setRecord(updated);
      setCancelReason("");
      showToast({
        type: "success",
        title: "Instruction cancelled",
        message: updated.referenceNumber,
      });
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(attachmentId: string, fileName: string) {
    if (!record) return;
    try {
      const blob = await downloadCompanyAssessorAttachmentBlob(
        record.id,
        attachmentId
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (caught) {
      setError(nestErrorMessage(caught));
    }
  }

  return (
    <RoleGuard requiredPermission="assessor:view">
      <AppShell
        breadcrumbs={[
          { label: "External Assessors", href: "/assessors" },
          { label: record?.referenceNumber ?? "Instruction" },
        ]}
      >
        {loading ? (
          <PageLoader label="Loading external assessment..." />
        ) : !record ? (
          <EmptyState
            title="External assessment not found"
            description="This instruction is missing or belongs to another company."
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={record.referenceNumber}
              description={`${record.assessorFirmName} (${record.assessorLicenseNumber}) · ${scopeLabel(record.scope)}`}
              badge={<StatusBadge status={statusLabel(record.status)} showDot />}
              actions={
                <div className="flex gap-3">
                  {record.accidentId ? (
                    <Link
                      href={`/accidents/${record.accidentId}`}
                      className="text-sm font-semibold text-primary hover:underline"
                    >
                      Open accident
                    </Link>
                  ) : null}
                  {record.claimId ? (
                    <Link
                      href={`/claims/${record.claimId}`}
                      className="text-sm font-semibold text-primary hover:underline"
                    >
                      Open claim
                    </Link>
                  ) : null}
                </div>
              }
            />

            {error ? <AlertBanner type="error" message={error} /> : null}

            <section className={`${panel} space-y-4 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">
                Instruction &amp; shared snapshot
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Assessor firm" value={record.assessorFirmName} />
                <Field label="License" value={record.assessorLicenseNumber} />
                <Field label="Scope" value={scopeLabel(record.scope)} />
                <Field label="Accident ref" value={record.snapshot.accidentRef} />
                <Field label="Claim ref" value={record.snapshot.claimRef} />
                <Field
                  label="Vehicle"
                  value={
                    [record.snapshot.vehiclePlate, record.snapshot.vehicleSummary]
                      .filter(Boolean)
                      .join(" · ") || null
                  }
                />
                <Field label="Location" value={record.snapshot.location} />
                <Field label="Inspection contact" value={record.snapshot.contactName} />
                <Field label="Contact phone" value={record.snapshot.contactPhone} />
              </dl>
              <Field label="Instruction notes" value={record.instructionNotes} />
              {record.declineReason ? (
                <Field label="Decline reason" value={record.declineReason} />
              ) : null}
              {record.cancelReason ? (
                <Field label="Cancellation reason" value={record.cancelReason} />
              ) : null}
            </section>

            {/* Submitted Report */}
            <section className={`${panel} space-y-4 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">
                Submitted independent report
              </h2>
              {!record.reportVisible || !record.report ? (
                <p className="text-sm text-navy/65">
                  The assessor firm has not submitted a final report yet.
                  Work-in-progress drafts remain confidential inside the firm until
                  submission.
                </p>
              ) : (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Field
                      label="Inspection date"
                      value={
                        record.report.inspectionDate
                          ? formatDisplayDate(record.report.inspectionDate)
                          : null
                      }
                    />
                    <Field
                      label="Report number"
                      value={record.report.reportNumber}
                    />
                    <Field
                      label="Damage severity"
                      value={record.report.damageSeverity}
                    />
                    <Field
                      label="Estimated loss (ETB)"
                      value={
                        record.report.estimatedLossAmount !== null
                          ? `ETB ${record.report.estimatedLossAmount.toLocaleString()}`
                          : null
                      }
                    />
                    <Field
                      label="Recommended action"
                      value={record.report.recommendedAction}
                    />
                    <Field
                      label="Submitted"
                      value={
                        record.report.submittedAt
                          ? formatDisplayDate(record.report.submittedAt.slice(0, 10))
                          : null
                      }
                    />
                  </dl>
                  <Field
                    label="Findings summary"
                    value={record.report.findingsSummary}
                  />
                  <Field
                    label="Cause & circumstances analysis"
                    value={record.report.causeAnalysis}
                  />
                  <Field
                    label="Fraud indicators / inconsistencies"
                    value={record.report.fraudIndicators}
                  />
                </>
              )}

              {record.reportVisible && record.attachments.length > 0 ? (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-navy/60">
                    Supporting attachments
                  </h3>
                  <ul className="divide-y divide-navy/10">
                    {record.attachments.map((att) => (
                      <li
                        key={att.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                      >
                        <span>
                          {att.fileName}{" "}
                          <span className="text-xs text-navy/60">
                            ({att.category})
                          </span>
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDownload(att.id, att.fileName)}
                        >
                          Download
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>

            {/* Insurer Review Actions */}
            {canInstruct && record.status === "REPORT_SUBMITTED" ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-midnight">
                  Review submitted report
                </h2>
                <TextArea
                  label="Review note (required when requesting clarification — min 10 chars)"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    loading={busy}
                    onClick={() => void handleReview("ACCEPT")}
                  >
                    Accept report
                  </Button>
                  <Button
                    variant="outline"
                    loading={busy}
                    onClick={() => void handleReview("REQUEST_CLARIFICATION")}
                  >
                    Request clarification
                  </Button>
                </div>
              </section>
            ) : null}

            {/* Cancel before completion */}
            {canInstruct &&
            [
              "INSTRUCTED",
              "ACCEPTED",
              "ASSIGNED",
              "IN_PROGRESS",
              "CLARIFICATION_REQUESTED",
            ].includes(record.status) ? (
              <section className={`${panel} grid gap-3 p-5 md:grid-cols-12 md:items-end`}>
                <TextInput
                  className="md:col-span-9"
                  label="Cancel instruction reason"
                  placeholder="Minimum 5 characters..."
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                />
                <div className="md:col-span-3 flex justify-end">
                  <Button
                    variant="outline"
                    loading={busy}
                    onClick={() => void handleCancel()}
                  >
                    Cancel instruction
                  </Button>
                </div>
              </section>
            ) : null}

            {record.history.length > 0 ? (
              <section className={`${panel} space-y-2 p-5`}>
                <h2 className="text-sm font-semibold text-midnight">
                  Activity timeline
                </h2>
                <ul className="space-y-1.5">
                  {record.history.map((entry) => (
                    <li key={entry.id} className="text-sm text-navy/80">
                      <span className="font-medium text-midnight">
                        {entry.actorName}
                      </span>
                      {" · "}
                      <span className="text-xs uppercase text-navy/55">
                        {entry.action.replace(/_/g, " ")}
                      </span>
                      {entry.note ? `: ${entry.note}` : ""}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function CompanyAssessorDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading external assessment..." />}>
      <CompanyAssessorDetailContent />
    </Suspense>
  );
}
