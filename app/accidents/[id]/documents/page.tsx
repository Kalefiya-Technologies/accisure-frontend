"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import { Download } from "lucide-react";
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
import {
  ACCIDENT_ATTACHMENT_CATEGORIES,
  downloadAccidentAttachment,
} from "@/app/lib/accidents-api";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { findReusedAccidentAttachments } from "@/app/lib/insurance-ops-core";
import type {
  AccidentAttachment,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import { listEvidenceReviews } from "@/app/lib/assessments-api";
import type { EvidenceReview } from "@/app/lib/staff-workflow-core";
import {
  recordEvidenceReview,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { EMPTY_WORKFLOW } from "@/app/lib/staff-workflow-core";

const CATEGORY_OPTIONS = ACCIDENT_ATTACHMENT_CATEGORIES.map((value) => ({
  value,
  label: value,
}));

function reuseOf(
  state: InsuranceOpsState,
  accidentId: string,
  attachment: AccidentAttachment
) {
  return (
    attachment.possibleReuse ??
    findReusedAccidentAttachments(
      state,
      accidentId,
      attachment.fileName,
      attachment.storageRef
    )
  );
}

function DownloadAttachmentButton({
  attachment,
}: {
  attachment: AccidentAttachment;
}) {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  async function download() {
    setDownloading(true);
    try {
      const blob = await downloadAccidentAttachment(attachment.storageRef);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      showToast({
        type: "error",
        title: "Download failed",
        message: nestErrorMessage(caught),
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      loading={downloading}
      leftIcon={<Download className="h-4 w-4" />}
      onClick={download}
    >
      Download
    </Button>
  );
}

export default function AccidentDocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, apiMode, addAccidentAttachment } = useInsuranceOps();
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
  const [category, setCategory] = useState<string>(CATEGORY_OPTIONS[0].value);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [remoteReviews, setRemoteReviews] = useState<EvidenceReview[]>([]);
  const nestEvidence = useCompanyApiSession();

  useEffect(() => {
    if (!nestEvidence || !id) return;
    void listEvidenceReviews(id)
      .then((rows) => setRemoteReviews(rows))
      .catch(() => setRemoteReviews([]));
  }, [id, nestEvidence]);

  const reviews = (
    nestEvidence ? remoteReviews : workflow.evidenceReviews
  ).filter(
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
        const reused = reuseOf(state, id, row);
        if (reused.length) {
          return (
            <span className="text-xs font-semibold text-error">
              Possible reuse · {reused[0].referenceNumber}
            </span>
          );
        }
        return (
          <span className="text-xs text-navy/70">
            {row.possibleReuse ? "No reuse found" : "Checksum pending service"}
          </span>
        );
      },
    },
    {
      key: "download",
      header: "Actions",
      align: "right",
      render: (row) =>
        apiMode ? <DownloadAttachmentButton attachment={row} /> : null,
    },
  ];

  const reuseWarnings = useMemo(() => {
    if (!accident) return [];
    return accident.attachments.flatMap((attachment) =>
      reuseOf(state, accident.id, attachment)
    );
  }, [accident, state]);

  async function handleUpload() {
    setError(null);
    if (!currentUser) {
      setError("No authenticated user.");
      return;
    }
    if (!files.length) {
      setError("Choose at least one file.");
      return;
    }
    const actor = {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      permissions: effectivePermissions,
    };
    setUploading(true);
    let uploaded = 0;
    for (const file of files) {
      const result = await addAccidentAttachment(actor, id, {
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        category,
        storageRef: file.id,
        file: file.file,
      });
      if (!result.ok) {
        setUploading(false);
        setFiles(files.slice(uploaded));
        setError(result.error ?? "Upload failed.");
        return;
      }
      uploaded += 1;
    }
    setUploading(false);
    showToast({
      type: "success",
      title: "Evidence uploaded",
      message: `${uploaded} file(s) attached to this accident.`,
    });
    setFiles([]);
  }

  async function reviewAttachment(
    attachmentId: string,
    decision: "Accepted" | "Rejected" | "Clarification requested"
  ) {
    if (!currentUser) return;
    const result = await recordEvidenceReview(currentUser.id, {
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
    if (nestEvidence) {
      const rows = await listEvidenceReviews(id);
      setRemoteReviews(rows);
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
            message={
              apiMode
                ? "The same file is attached to another accident report. Review before accepting."
                : "A file name or storage reference also appears on another accident. Review before accepting."
            }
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
              accept=".jpg,.jpeg,.png,.pdf,.mp4,.mov"
              maxSizeMB={20}
              helperText="Photos (JPG, PNG) and PDFs up to 10 MB; videos (MP4, MOV) up to 20 MB."
            />
            <Button
              variant="primary"
              loading={uploading}
              onClick={() => void handleUpload()}
            >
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
