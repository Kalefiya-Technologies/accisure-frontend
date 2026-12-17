"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { FileText } from "lucide-react";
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
import { formatDisplayDate } from "@/app/lib/date-utils";
import type { ClaimAttachment } from "@/app/lib/insurance-ops-types";

const CATEGORY_OPTIONS = [
  { value: "Accident scene photographs", label: "Accident scene photographs" },
  { value: "Damage photographs", label: "Damage photographs" },
  { value: "Police reports", label: "Police reports" },
  { value: "Supporting evidence", label: "Supporting evidence" },
  { value: "Other supporting documents", label: "Other supporting documents" },
];

export default function ClaimDocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, addClaimAttachment } = useInsuranceOps();
  const { showToast } = useToast();
  const claim = state.claims.find((entry) => entry.id === id);
  const canEdit = hasPermission("claim:edit");
  const readOnly =
    claim?.status === "Closed" || claim?.status === "Settled";

  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0].value);
  const [error, setError] = useState<string | null>(null);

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
  ];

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
      const result = addClaimAttachment(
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
      message: `${files.length} file(s) attached to this claim.`,
    });
    setFiles([]);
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
              onChange={(event) => setCategory(event.target.value)}
              options={CATEGORY_OPTIONS}
            />
            <FileUpload
              files={files}
              onChange={setFiles}
              accept="image/*,.pdf,.doc,.docx"
            />
            <Button type="button" variant="primary" onClick={handleUpload}>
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
