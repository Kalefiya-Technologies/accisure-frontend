"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertBanner,
  Button,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  TextArea,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { isCustomerApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  appealPortalClaim,
  downloadPortalFile,
  fetchPortalClaim,
  uploadPortalForm,
  type PortalClaimDetail,
} from "@/app/lib/portal-api";

const CLAIM_CATEGORIES = [
  { value: "SCENE_PHOTO", label: "Scene photo" },
  { value: "DAMAGE_PHOTO", label: "Damage photo" },
  { value: "POLICE_REPORT", label: "Police report" },
  { value: "SUPPORTING_EVIDENCE", label: "Supporting evidence" },
  { value: "OTHER", label: "Other" },
];

export default function PortalClaimPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const [claim, setClaim] = useState<PortalClaimDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("DAMAGE_PHOTO");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const saved = await fetchPortalClaim(params.id);
    setClaim(saved);
  }, [params.id]);

  useEffect(() => {
    if (!isCustomerApiSession() || loadBackendTokens()?.portal !== "CUSTOMER") {
      router.replace("/portal/login");
      return;
    }
    load()
      .catch((cause) => setError(nestErrorMessage(cause)))
      .finally(() => setLoading(false));
  }, [load, router]);

  async function handleAppeal(event: React.FormEvent) {
    event.preventDefault();
    if (!claim) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await appealPortalClaim(claim.id, note.trim(), claim.updatedAt);
      setClaim(saved);
      setNote("");
      showToast({
        type: "success",
        title: "Appeal submitted",
        message: "The claim returned to under review. You may appeal only once.",
      });
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!claim || !file) {
      setError("Choose a file to upload.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", category);
      await uploadPortalForm(`/api/v1/portal/claims/${claim.id}/attachments`, form);
      await load();
      setFile(null);
      showToast({ type: "success", title: "Document uploaded", message: file.name });
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <PageLoader label="Loading claim..." />;
  }

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title={claim?.referenceNumber ?? "Claim"}
          description={claim ? `${claim.accidentReference} · ${claim.damageType}` : undefined}
          badge={claim ? <StatusBadge status={claim.status} /> : undefined}
          actions={
            <Link
              href="/portal"
              className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:bg-card"
            >
              Back to portal
            </Link>
          }
        />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {claim ? (
          <>
            <section className={`${panel} space-y-2 p-5 text-sm text-navy/80`}>
              <p>{claim.description}</p>
              <p className="text-xs text-navy/55">
                Submitted {claim.submittedAt} · Accident {claim.accidentDate}
              </p>
            </section>

            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Status history</h2>
              {claim.decisions.length === 0 ? (
                <p className="text-xs text-navy/55">No decisions recorded yet.</p>
              ) : (
                claim.decisions.map((decision) => (
                  <div key={decision.id} className="border-b border-border pb-2 text-xs last:border-0">
                    <p className="font-semibold text-navy">
                      {decision.action} → {decision.toStatus}
                    </p>
                    <p className="text-navy/70">{decision.note}</p>
                    <p className="text-navy/45">{decision.createdAt}</p>
                  </div>
                ))
              )}
            </section>

            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Documents</h2>
              {claim.attachments.length === 0 ? (
                <p className="text-xs text-navy/55">No documents uploaded yet.</p>
              ) : (
                claim.attachments.map((attachment) => (
                  <button
                    key={attachment.id}
                    type="button"
                    className="block text-left text-xs font-semibold text-primary hover:underline"
                    onClick={() => {
                      void downloadPortalFile(attachment.downloadPath).then((blob) => {
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement("a");
                        link.href = url;
                        link.download = attachment.fileName;
                        link.click();
                        URL.revokeObjectURL(url);
                      });
                    }}
                  >
                    {attachment.fileName} · {attachment.category}
                  </button>
                ))
              )}
              <form onSubmit={handleUpload} className="space-y-3 border-t border-border pt-3">
                <SelectDropdown
                  label="Document type"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  options={CLAIM_CATEGORIES}
                />
                <input
                  type="file"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="block w-full text-xs"
                />
                <Button type="submit" variant="outline" size="sm" loading={busy}>
                  Upload document
                </Button>
              </form>
            </section>

            {claim.status === "REJECTED" && claim.appealCount < 1 ? (
              <form onSubmit={handleAppeal} className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Appeal this rejection</h2>
                <p className="text-xs text-navy/65">
                  You may appeal once. The claim returns to under review.
                </p>
                <TextArea
                  label="Appeal reason"
                  required
                  rows={4}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <Button type="submit" variant="primary" loading={busy}>
                  Submit appeal
                </Button>
              </form>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
