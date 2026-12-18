"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import {
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  EmptyState,
  FileUpload,
  SelectDropdown,
  useToast,
  type UploadedFileItem,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  CLAIM_ATTACHMENT_CATEGORIES,
  downloadClaimAttachment,
} from "@/app/lib/claims-api";
import { formatDisplayDate } from "@/app/lib/date-utils";
import type { ClaimAttachment } from "@/app/lib/insurance-ops-types";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

const CATEGORY_OPTIONS = CLAIM_ATTACHMENT_CATEGORIES.map((value) => ({
  value,
  label: value,
}));

function DownloadClaimAttachmentButton({
  attachment,
}: {
  attachment: ClaimAttachment;
}) {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);
  async function download() {
    setDownloading(true);
    try {
      const blob = await downloadClaimAttachment(attachment.storageRef);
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

export default function ClaimDocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, apiMode, addClaimAttachment } = useInsuranceOps();
  const { showToast } = useToast();
  const claim = state.claims.find((entry) => entry.id === id);
  const canEdit = hasPermission("claim:edit");
  const readOnly =
    claim?.status === "Closed" || claim?.status === "Settled";

  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0].value);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const columns: DataTableColumn<ClaimAttachment>[] = [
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
      key: "uploadedBy",
      header: "By",
      render: (row) => (
        <span className="font-mono text-xs text-navy/70">{row.uploadedBy}</span>
      ),
    },
    {
      key: "download",
      header: "Actions",
      align: "right",
      render: (row) =>
        apiMode ? <DownloadClaimAttachmentButton attachment={row} /> : null,
    },
  ];

  async function handleUpload() {
    setError(null);
    if (uploading) return;
    if (!currentUser) {
      setError("No authenticated user.");
      return;
    }
    if (!files.length) {
      setError("Choose at least one file.");
      return;
    }
    setUploading(true);
    for (const file of files) {
      const result = await addClaimAttachment(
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
          file: file.file,
        }
      );
      if (!result.ok) {
        setError(result.error ?? "Upload failed.");
        setUploading(false);
        return;
      }
    }
    showToast({
      type: "success",
      title: "Evidence uploaded",
      message: `${files.length} file(s) attached to this claim.`,
    });
    setFiles([]);
    setUploading(false);
  }

  return (
    <ClaimDetailShell claimId={id}>
      <div className="space-y-4">
        <p className="text-sm text-navy/70">
          Claim attachments only. Accident evidence stays on the accident record.
        </p>
        {canEdit && claim && !readOnly && (
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">Upload evidence</h2>
            {error && (
              <AlertBanner
                type="error"
                title="Upload failed"
                message={error}
                onDismiss={() => setError(null)}
              />
            )}
            <SelectDropdown
              label="Category"
              value={category}
              onChange={(event) => {
                const next = CLAIM_ATTACHMENT_CATEGORIES.find(
                  (value) => value === event.target.value
                );
                if (next) setCategory(next);
              }}
              options={CATEGORY_OPTIONS}
            />
            <FileUpload
              files={files}
              onChange={setFiles}
              accept="image/jpeg,image/png,application/pdf,video/mp4,video/quicktime"
              maxSizeMB={20}
            />
            <Button
              type="button"
              variant="primary"
              loading={uploading}
              disabled={uploading}
              onClick={() => void handleUpload()}
            >
              Attach files
            </Button>
          </section>
        )}
        {!claim?.attachments.length ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No claim documents"
            description="Uploaded claim evidence will appear here."
          />
        ) : (
          <DataTable
            data={claim.attachments}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No claim documents"
          />
        )}
      </div>
    </ClaimDetailShell>
  );
}
