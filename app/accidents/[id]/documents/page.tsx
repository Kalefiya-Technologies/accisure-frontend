"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import {
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  EmptyState,
  FileUpload,
  SelectDropdown,
  TextArea,
  useToast,
  type UploadedFileItem,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { findReusedAccidentAttachments } from "@/app/lib/insurance-ops-core";
import type { AccidentAttachment } from "@/app/lib/insurance-ops-types";
import {
  recordEvidenceReview,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { useSyncExternalStore } from "react";
import { EMPTY_WORKFLOW } from "@/app/lib/staff-workflow-core";

const CATEGORY_OPTIONS = [
  { value: "Accident scene photographs", label: "Accident scene photographs" },
  { value: "Damage photographs", label: "Damage photographs" },
  { value: "Video", label: "Video" },
  { value: "Police reports", label: "Police reports" },
  { value: "Vehicle registration", label: "Vehicle registration" },
  { value: "Supporting evidence", label: "Supporting evidence" },
];

export default function AccidentDocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, addAccidentAttachment } = useInsuranceOps();
  const { showToast } = useToast();
  const workflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const accident = state.accidents.find((entry) => entry.id === id);
  const canEdit = hasPermission("accident:edit");
  const canReview = hasPermission("accident:review");
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0].value);
  const [error, setError] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const reviews = workflow.evidenceReviews.filter(
    (entry) => entry.accidentId === id
  );

  const columns: DataTableColumn<AccidentAttachment>[] = [
    {
      key: "fileName",
      header: "File",
      render: (row) => (
        <span className="text-sm font-medium text-midnight">{row.fileName}</span>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (row) => <span className="text-sm">{row.category}</span>,
    },
    {
      key: "uploadedAt",
      header: "Uploaded",
      render: (row) => (
        <span className="text-sm">
          {formatDisplayDate(row.uploadedAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: "reused",
      header: "Integrity",
      render: (row) => {
        const reused = findReusedAccidentAttachments(
          state,
          id,
          row.fileName,
          row.storageRef
        );
        return reused.length ? (
          <span className="text-xs font-semibold text-error">
            Possible reuse · {reused[0].referenceNumber}
          </span>
        ) : (
          <span className="text-xs text-navy/70">Checksum pending service</span>
        );
      },
    },
  ];

  const reuseWarnings = useMemo(() => {
    if (!accident) return [];
    return accident.attachments.flatMap((attachment) =>
      findReusedAccidentAttachments(
        state,
        accident.id,
        attachment.fileName,
        attachment.storageRef
      )
    );
  }, [accident, state]);

  function handleUpload() {
    setError(null);
    if (!currentUser) {
      setError("No authenticated user.");
      return;
    }
    if (!files.length) {
      setError("Choose at least one file.");
      return;
    }
    for (const file of files) {
      const result = addAccidentAttachment(
        {
          accountId: currentUser.id,
          name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
          permissions: effectivePermissions,
        },
        id,
        {
          fileName: file.name,
          fileType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          category,
          storageRef: file.id,
        }
      );
      if (!result.ok) {
        setError(result.error ?? "Upload failed.");
        return;
      }
    }
    showToast({
      type: "success",
      title: "Evidence uploaded",
      message: `${files.length} file(s) attached to this accident.`,
    });
    setFiles([]);
  }

  function reviewAttachment(
    attachmentId: string,
    decision: "Accepted" | "Rejected" | "Clarification requested"
  ) {
    if (!currentUser) return;
    const result = recordEvidenceReview(currentUser.id, {
      accidentId: id,
      attachmentId,
      decision,
      note: reviewNote,
      reusedPhoto: reuseWarnings.length > 0,
    });
    if (!result.ok) {
      setError(result.error ?? "Unable to record the evidence decision.");
      return;
    }
    showToast({
      type: "success",
      title: "Evidence reviewed",
      message: decision,
    });
    setReviewNote("");
  }

  return (
    <AccidentDetailShell accidentId={id}>
      <div className="space-y-4">
        <p className="text-sm text-navy/70">
          Photographs, videos, and supporting documents for this accident.
          Claim files stay on the claim record.
        </p>
        {reuseWarnings.length > 0 ? (
          <AlertBanner
            type="warning"
            title="Possible reused photograph"
            message="A file name or storage reference also appears on another accident. Review before accepting."
          />
        ) : null}
        {error ? <AlertBanner type="error" message={error} /> : null}

        {canEdit && accident?.status !== "Closed" ? (
          <section className={`${panel} space-y-3 p-5`}>
            <SelectDropdown
              label="Category"
              value={category}
              options={CATEGORY_OPTIONS}
              onChange={(event) => setCategory(event.target.value)}
            />
            <FileUpload
              files={files}
              onChange={setFiles}
              accept="image/*,video/*,.pdf"
            />
            <Button variant="primary" onClick={handleUpload}>
              Upload evidence
            </Button>
          </section>
        ) : null}

        {!accident?.attachments.length ? (
          <EmptyState
            title="No evidence yet"
            description="Uploaded accident photographs and documents will appear here."
          />
        ) : (
          <DataTable
            data={accident.attachments}
            columns={columns}
            keyExtractor={(row) => row.id}
          />
        )}

        {canReview && accident?.attachments.length ? (
          <section className={`${panel} space-y-3 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              Accept or request replacement
            </h2>
            <TextArea
              label="Review note"
              rows={3}
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {accident.attachments.map((attachment) => (
                <div key={attachment.id} className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => reviewAttachment(attachment.id, "Accepted")}
                  >
                    Accept {attachment.fileName}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      reviewAttachment(attachment.id, "Clarification requested")
                    }
                  >
                    Request clarification
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => reviewAttachment(attachment.id, "Rejected")}
                  >
                    Reject
                  </Button>
                </div>
              ))}
            </div>
            {reviews.length ? (
              <ul className="space-y-1 text-xs text-navy/70">
                {reviews.map((review) => (
                  <li key={review.id}>
                    {review.decision} · {review.attachmentId} · {review.createdAt}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </AccidentDetailShell>
  );
}
