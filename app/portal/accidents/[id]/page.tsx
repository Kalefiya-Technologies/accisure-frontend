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
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { isCustomerApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  downloadPortalFile,
  fetchPortalAccident,
  uploadPortalForm,
  type PortalAccidentDetail,
} from "@/app/lib/portal-api";

const CATEGORIES = [
  { value: "SCENE_PHOTO", label: "Scene photo" },
  { value: "DAMAGE_PHOTO", label: "Damage photo" },
  { value: "VIDEO", label: "Video" },
  { value: "POLICE_REPORT", label: "Police report" },
  { value: "VEHICLE_REGISTRATION", label: "Vehicle registration" },
  { value: "SUPPORTING_EVIDENCE", label: "Supporting evidence" },
];

export default function PortalAccidentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const [accident, setAccident] = useState<PortalAccidentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("SCENE_PHOTO");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setAccident(await fetchPortalAccident(params.id));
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

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!accident || !file) {
      setError("Choose a file to upload.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", category);
      await uploadPortalForm(`/api/v1/portal/accidents/${accident.id}/attachments`, form);
      await load();
      setFile(null);
      showToast({ type: "success", title: "Evidence uploaded", message: file.name });
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <PageLoader label="Loading accident report..." />;

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title={accident?.referenceNumber ?? "Accident"}
          description={
            accident
              ? `${accident.accidentDate} ${accident.accidentTime} · ${accident.location}`
              : undefined
          }
          badge={accident ? <StatusBadge status={accident.status} /> : undefined}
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
        {accident ? (
          <>
            <section className={`${panel} space-y-2 p-5 text-sm text-navy/80`}>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                {accident.categoryName} · {accident.city}, {accident.region}
              </p>
              <p>{accident.description}</p>
            </section>
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Evidence</h2>
              {(accident.attachments ?? []).length === 0 ? (
                <p className="text-xs text-navy/55">No files uploaded yet.</p>
              ) : (
                accident.attachments.map((attachment) => (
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
                  label="File type"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  options={CATEGORIES}
                />
                <input
                  type="file"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="block w-full text-xs"
                />
                <Button type="submit" variant="outline" size="sm" loading={busy}>
                  Upload evidence
                </Button>
              </form>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
