"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertBanner,
  Button,
  DatePicker,
  EmptyState,
  PageHeader,
  PageLoader,
  SelectDropdown,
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
  acceptFirmAssignment,
  assignFirmAssessor,
  declineFirmAssignment,
  downloadFirmAttachmentBlob,
  getFirmAssignment,
  listFirmStaff,
  saveFirmDraft,
  scopeLabel,
  startFirmInspection,
  statusLabel,
  submitFirmReport,
  uploadFirmAttachment,
  type AssessorStaffMember,
  type DamageSeverityValue,
  type ExternalAssessmentRecord,
  type ExternalAttachmentCategory,
} from "@/app/lib/assessor-api";
import { AssessorGuard } from "@/app/assessor/_components/AssessorGuard";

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

const RECOMMENDED_ACTIONS = [
  { value: "", label: "Select recommendation" },
  { value: "REPAIR", label: "Approve for Repair" },
  { value: "TOTAL_LOSS", label: "Declare Total Loss" },
  { value: "FURTHER_INVESTIGATION", label: "Further Technical / Fraud Investigation" },
  { value: "REJECT_SUSPECTED_FRAUD", label: "Flag Suspected Fraud / Inconsistency" },
];

const SEVERITIES: { value: "" | DamageSeverityValue; label: string }[] = [
  { value: "", label: "Select damage severity" },
  { value: "MINOR", label: "Minor" },
  { value: "MODERATE", label: "Moderate" },
  { value: "SEVERE", label: "Severe" },
  { value: "TOTAL_LOSS", label: "Total Loss" },
];

function AssessorDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [record, setRecord] = useState<ExternalAssessmentRecord | null>(null);
  const [staff, setStaff] = useState<AssessorStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [declineReason, setDeclineReason] = useState("");
  const [selectedAssessorId, setSelectedAssessorId] = useState("");

  // Structured report fields
  const [inspectionDate, setInspectionDate] = useState("");
  const [findingsSummary, setFindingsSummary] = useState("");
  const [causeAnalysis, setCauseAnalysis] = useState("");
  const [damageSeverity, setDamageSeverity] = useState<"" | DamageSeverityValue>("");
  const [estimatedLossAmount, setEstimatedLossAmount] = useState("");
  const [recommendedAction, setRecommendedAction] = useState("");
  const [fraudIndicators, setFraudIndicators] = useState("");
  const [reportNumber, setReportNumber] = useState("");

  // Attachment upload
  const [uploadCategory, setUploadCategory] =
    useState<ExternalAttachmentCategory>("REPORT_PDF");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const canAssign = hasPermission("assessor:assign");
  const canInspect = hasPermission("assessor:inspect");
  const canSubmit = hasPermission("assessor:submit");

  function hydrateForm(next: ExternalAssessmentRecord) {
    setRecord(next);
    setSelectedAssessorId(next.assignedAssessorId ?? "");
    if (next.report) {
      setInspectionDate(next.report.inspectionDate ?? "");
      setFindingsSummary(next.report.findingsSummary ?? "");
      setCauseAnalysis(next.report.causeAnalysis ?? "");
      setDamageSeverity(next.report.damageSeverity ?? "");
      setEstimatedLossAmount(
        next.report.estimatedLossAmount !== null
          ? String(next.report.estimatedLossAmount)
          : ""
      );
      setRecommendedAction(next.report.recommendedAction ?? "");
      setFraudIndicators(next.report.fraudIndicators ?? "");
      setReportNumber(next.report.reportNumber ?? "");
    }
  }

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      const [detail, staffRows] = await Promise.all([
        getFirmAssignment(id),
        listFirmStaff().catch(() => [] as AssessorStaffMember[]),
      ]);
      hydrateForm(detail);
      setStaff(staffRows);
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

  const activeStaff = useMemo(
    () => staff.filter((member) => member.status === "ACTIVE"),
    [staff]
  );

  const assignedName = useMemo(() => {
    if (!record?.assignedAssessorId) return "Unassigned";
    const found = staff.find((entry) => entry.id === record.assignedAssessorId);
    return found
      ? `${found.firstName} ${found.lastName}`.trim()
      : record.assignedAssessorId;
  }, [record, staff]);

  const editableStatus =
    record &&
    ["ACCEPTED", "ASSIGNED", "IN_PROGRESS", "CLARIFICATION_REQUESTED"].includes(
      record.status
    );

  async function runAction(
    fn: () => Promise<ExternalAssessmentRecord>,
    successTitle: string
  ) {
    setBusy(true);
    setError(null);
    try {
      const updated = await fn();
      hydrateForm(updated);
      showToast({ type: "success", title: successTitle, message: updated.referenceNumber });
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  function buildPayload() {
    const parsedAmount =
      estimatedLossAmount.trim() !== "" ? Number(estimatedLossAmount) : undefined;
    return {
      ...(inspectionDate ? { inspectionDate } : {}),
      ...(findingsSummary.trim() ? { findingsSummary } : {}),
      ...(causeAnalysis.trim() ? { causeAnalysis } : {}),
      ...(damageSeverity ? { damageSeverity } : {}),
      ...(parsedAmount !== undefined && !Number.isNaN(parsedAmount)
        ? { estimatedLossAmount: parsedAmount }
        : {}),
      ...(recommendedAction ? { recommendedAction } : {}),
      ...(fraudIndicators.trim() ? { fraudIndicators } : {}),
      ...(reportNumber.trim() ? { reportNumber } : {}),
    };
  }

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!record || !uploadFile) return;
    setBusy(true);
    setError(null);
    try {
      await uploadFirmAttachment(record.id, uploadFile, uploadCategory);
      setUploadFile(null);
      await reload();
      showToast({
        type: "success",
        title: "Attachment uploaded",
        message: uploadFile.name,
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
      const blob = await downloadFirmAttachmentBlob(record.id, attachmentId);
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
    <AssessorGuard
      breadcrumbs={[
        { label: "Assignments", href: "/assessor" },
        { label: record?.referenceNumber ?? "Assignment" },
      ]}
    >
      {loading ? (
        <PageLoader label="Loading assignment..." />
      ) : !record ? (
        <EmptyState
          title="Assignment not found"
          description="This external assessment instruction is missing or belongs to another firm."
        />
      ) : (
        <div className="space-y-5">
          <PageHeader
            title={record.referenceNumber}
            description={`${scopeLabel(record.scope)} · Instructed by ${record.insurerName}`}
            badge={<StatusBadge status={statusLabel(record.status)} showDot />}
          />

          {error ? <AlertBanner type="error" message={error} /> : null}

          {record.status === "CLARIFICATION_REQUESTED" &&
          record.insurerReviewNote ? (
            <AlertBanner
              type="warning"
              message={`Insurer requested clarification: ${record.insurerReviewNote}`}
            />
          ) : null}

          {/* Curated Read-Only Case Snapshot */}
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              Curated instruction snapshot
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Instructing insurer" value={record.insurerName} />
              <Field label="Accident ref" value={record.snapshot.accidentRef} />
              <Field label="Claim ref" value={record.snapshot.claimRef} />
              <Field
                label="Accident date"
                value={formatDisplayDate(record.snapshot.accidentDate.slice(0, 10))}
              />
              <Field label="Location" value={record.snapshot.location} />
              <Field
                label="Vehicle"
                value={
                  [record.snapshot.vehiclePlate, record.snapshot.vehicleSummary]
                    .filter(Boolean)
                    .join(" · ") || null
                }
              />
              <Field label="Inspection contact" value={record.snapshot.contactName} />
              <Field label="Contact phone" value={record.snapshot.contactPhone} />
              <Field label="Assigned assessor" value={assignedName} />
            </dl>
            <Field label="Accident description" value={record.snapshot.description} />
            <Field label="Insurer instructions" value={record.instructionNotes} />
          </section>

          {/* Workflow Controls */}
          {record.status === "INSTRUCTED" ? (
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">
                Respond to instruction
              </h2>
              <div className="flex flex-wrap gap-2">
                {canInspect || canAssign ? (
                  <Button
                    variant="primary"
                    loading={busy}
                    onClick={() =>
                      void runAction(
                        () => acceptFirmAssignment(record.id),
                        "Instruction accepted"
                      )
                    }
                  >
                    Accept instruction
                  </Button>
                ) : null}
              </div>
              {canAssign ? (
                <div className="grid gap-3 pt-2 md:grid-cols-12 md:items-end">
                  <TextInput
                    className="md:col-span-9"
                    label="Decline reason (required to decline)"
                    value={declineReason}
                    onChange={(event) => setDeclineReason(event.target.value)}
                    placeholder="e.g. Outside geographic coverage or conflict of interest"
                  />
                  <div className="md:col-span-3 flex justify-end">
                    <Button
                      variant="outline"
                      loading={busy}
                      onClick={() =>
                        void runAction(
                          () => declineFirmAssignment(record.id, declineReason),
                          "Instruction declined"
                        )
                      }
                    >
                      Decline instruction
                    </Button>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {canAssign &&
          ["INSTRUCTED", "ACCEPTED", "ASSIGNED"].includes(record.status) ? (
            <section className={`${panel} grid gap-3 p-5 md:grid-cols-12 md:items-end`}>
              <SelectDropdown
                className="md:col-span-8"
                label="Assign firm assessor"
                value={selectedAssessorId}
                options={[
                  { value: "", label: "Select active firm assessor" },
                  ...activeStaff.map((member) => ({
                    value: member.id,
                    label: `${member.firstName} ${member.lastName}`.trim(),
                  })),
                ]}
                onChange={(event) => setSelectedAssessorId(event.target.value)}
              />
              <div className="md:col-span-4 flex justify-end">
                <Button
                  variant="outline"
                  loading={busy}
                  onClick={() => {
                    if (!selectedAssessorId) {
                      setError("Select an active firm assessor.");
                      return;
                    }
                    void runAction(
                      () => assignFirmAssessor(record.id, selectedAssessorId),
                      "Assessor assigned"
                    );
                  }}
                >
                  Assign assessor
                </Button>
              </div>
            </section>
          ) : null}

          {canInspect &&
          ["ACCEPTED", "ASSIGNED", "CLARIFICATION_REQUESTED"].includes(
            record.status
          ) ? (
            <div className="flex justify-end">
              <Button
                variant="outline"
                loading={busy}
                onClick={() =>
                  void runAction(
                    () => startFirmInspection(record.id),
                    "Inspection started"
                  )
                }
              >
                Start inspection
              </Button>
            </div>
          ) : null}

          {/* Structured Deliverables Form */}
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              Independent assessment report
            </h2>
            <p className="text-xs text-navy/65">
              Saved drafts remain private inside your firm. Once submitted, the
              instructing insurer receives the structured report and all uploaded
              attachments for review.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <DatePicker
                label="Inspection date *"
                value={inspectionDate}
                onChange={(event) => setInspectionDate(event.target.value)}
                disabled={!editableStatus}
              />
              <TextInput
                label="Official report number (optional)"
                value={reportNumber}
                onChange={(event) => setReportNumber(event.target.value)}
                disabled={!editableStatus}
              />
              <SelectDropdown
                label="Damage severity *"
                value={damageSeverity}
                options={SEVERITIES}
                onChange={(event) =>
                  setDamageSeverity(event.target.value as "" | DamageSeverityValue)
                }
                disabled={!editableStatus}
              />
              <TextInput
                label="Estimated repair / loss amount (ETB)"
                type="number"
                value={estimatedLossAmount}
                onChange={(event) => setEstimatedLossAmount(event.target.value)}
                disabled={!editableStatus}
              />
              <SelectDropdown
                className="md:col-span-2"
                label="Recommended action *"
                value={recommendedAction}
                options={RECOMMENDED_ACTIONS}
                onChange={(event) => setRecommendedAction(event.target.value)}
                disabled={!editableStatus}
              />
              <TextArea
                className="md:col-span-2"
                label="Executive findings summary * (min 20 characters)"
                value={findingsSummary}
                onChange={(event) => setFindingsSummary(event.target.value)}
                disabled={!editableStatus}
              />
              <TextArea
                className="md:col-span-2"
                label="Technical cause & circumstances analysis"
                value={causeAnalysis}
                onChange={(event) => setCauseAnalysis(event.target.value)}
                disabled={!editableStatus}
              />
              <TextArea
                className="md:col-span-2"
                label="Fraud indicators / inconsistencies (optional)"
                value={fraudIndicators}
                onChange={(event) => setFraudIndicators(event.target.value)}
                disabled={!editableStatus}
              />
            </div>
            {editableStatus ? (
              <div className="flex flex-wrap gap-2">
                {canInspect ? (
                  <Button
                    variant="outline"
                    loading={busy}
                    onClick={() =>
                      void runAction(
                        () => saveFirmDraft(record.id, buildPayload()),
                        "Draft saved"
                      )
                    }
                  >
                    Save private draft
                  </Button>
                ) : null}
                {canSubmit ? (
                  <Button
                    variant="primary"
                    loading={busy}
                    onClick={() =>
                      void runAction(
                        () => submitFirmReport(record.id, buildPayload()),
                        "Report submitted to insurer"
                      )
                    }
                  >
                    Submit report to insurer
                  </Button>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Attachments */}
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              Inspection photos &amp; report documents
            </h2>
            {editableStatus && canInspect ? (
              <form
                onSubmit={handleUpload}
                className="grid gap-3 md:grid-cols-12 md:items-end"
              >
                <SelectDropdown
                  className="md:col-span-4"
                  label="Category"
                  value={uploadCategory}
                  options={[
                    { value: "REPORT_PDF", label: "Signed Report (PDF)" },
                    { value: "INSPECTION_PHOTO", label: "Inspection Photo" },
                    { value: "ESTIMATE_SHEET", label: "Valuation / Estimate Sheet" },
                    { value: "OTHER", label: "Other Document" },
                  ]}
                  onChange={(event) =>
                    setUploadCategory(
                      event.target.value as ExternalAttachmentCategory
                    )
                  }
                />
                <div className="md:col-span-5">
                  <label className="mb-1.5 block text-sm font-medium text-midnight">
                    File (PDF, JPEG, PNG, WebP — max 10 MB)
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setUploadFile(event.target.files?.[0] ?? null)
                    }
                    className="block w-full text-sm text-navy"
                  />
                </div>
                <div className="md:col-span-3 flex justify-end">
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={!uploadFile}
                    loading={busy}
                  >
                    Upload file
                  </Button>
                </div>
              </form>
            ) : null}

            {record.attachments.length === 0 ? (
              <p className="text-sm text-navy/65">No attachments uploaded yet.</p>
            ) : (
              <ul className="divide-y divide-navy/10">
                {record.attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-midnight">{att.fileName}</p>
                      <p className="text-xs text-navy/65">
                        {att.category} · {Math.max(1, Math.round(att.sizeBytes / 1024))}{" "}
                        KB
                      </p>
                    </div>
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
            )}
          </section>

          {/* Audit Timeline */}
          {record.history.length > 0 ? (
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">Activity timeline</h2>
              <ul className="space-y-2">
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
    </AssessorGuard>
  );
}

export default function AssessorDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading assignment..." />}>
      <AssessorDetailContent />
    </Suspense>
  );
}
