"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import { Download, FileArchive } from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  AlertBanner,
  Button,
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { downloadCustomerDocument } from "@/app/lib/crm-api";
import type { CustomerDocument } from "@/app/lib/insurance-ops-types";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

function DownloadDocumentButton({ record }: { record: CustomerDocument }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setDownloading(true);
    setError(null);
    try {
      const blob = await downloadCustomerDocument(record.storageRef);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = record.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <Button
        variant="outline"
        size="sm"
        loading={downloading}
        leftIcon={<Download className="h-4 w-4" />}
        onClick={download}
      >
        Download
      </Button>
      {error && <AlertBanner type="error" message={error} />}
    </div>
  );
}

function CustomerDocumentsContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { state, apiMode } = useInsuranceOps();
  const documents = state.documents
    .filter((document) => document.customerId === customerId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="documents-heading" className="space-y-4">
        <div>
          <h2
            id="documents-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Documents
          </h2>
          <p className="text-sm text-slate-600">
            Document metadata associated with this customer.
          </p>
        </div>

        {!apiMode && (
          <AlertBanner
            type="warning"
            title="Demo storage only"
            message="Files in this frontend demo use local or blob-style references and are not stored in production-secure document storage."
          />
        )}

        {documents.length === 0 ? (
          <EmptyState
            icon={<FileArchive className="h-6 w-6" />}
            title="No customer documents"
            description="Document metadata added for this customer will appear here."
          />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {documents.map((document) => (
              <li key={document.id} className={`${panel} p-4`}>
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                    <FileArchive className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="wrap-anywhere font-semibold text-slate-900">
                      {document.fileName}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {document.purpose}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <StatusBadge
                        status={document.fileType}
                        tone="neutral"
                        showIcon={false}
                      />
                      <StatusBadge
                        status={`${(document.sizeBytes / 1024).toFixed(1)} KB`}
                        tone="neutral"
                        showIcon={false}
                      />
                    </div>
                    <p className="mt-3 text-xs text-slate-600">
                      Uploaded by {document.uploadedBy} ·{" "}
                      <time dateTime={document.uploadedAt}>
                        {new Date(document.uploadedAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </time>
                    </p>
                    {(document.vehicleId || document.policyId) && (
                      <p className="mt-1 wrap-anywhere text-xs text-slate-600">
                        {[document.vehicleId, document.policyId]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {apiMode && <DownloadDocumentButton record={document} />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerDocumentsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer documents..." />}>
      <CustomerDocumentsContent />
    </Suspense>
  );
}
