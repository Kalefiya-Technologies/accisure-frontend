"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertBanner,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  fetchGuestReportPhotoUrl,
  listPoliceGuestReports,
  type PoliceGuestReportItem,
} from "@/app/lib/police-api";
import { openPoliceCaseFromGuestReport } from "@/app/police/police-store";
import { PoliceGuard } from "@/app/police/_components/PoliceGuard";

function parsePlates(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function PoliceGuestReportsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("NEW");
  const [reports, setReports] = useState<PoliceGuestReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [platesById, setPlatesById] = useState<Record<string, string>>({});
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [photoLoadingId, setPhotoLoadingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  async function reload(nextStatus = statusFilter) {
    setLoading(true);
    setError(null);
    try {
      const items = await listPoliceGuestReports(
        nextStatus === "ALL" ? undefined : nextStatus
      );
      setReports(items);
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    return () => {
      Object.values(photoUrls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photoUrls]);

  async function handlePreviewPhoto(guestReportId: string) {
    if (photoUrls[guestReportId]) return;
    setPhotoLoadingId(guestReportId);
    setError(null);
    try {
      const blobUrl = await fetchGuestReportPhotoUrl(guestReportId);
      setPhotoUrls((prev) => ({ ...prev, [guestReportId]: blobUrl }));
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setPhotoLoadingId(null);
    }
  }

  async function handleOpenInvestigation(report: PoliceGuestReportItem) {
    setOpeningId(report.id);
    setError(null);
    const plates = parsePlates(platesById[report.id] ?? "");
    const outcome = await openPoliceCaseFromGuestReport(report.id, {
      ...(plates.length ? { plateNumbers: plates } : {}),
    });
    setOpeningId(null);
    if (outcome.error) {
      setError(outcome.error);
      return;
    }
    showToast({
      type: "success",
      title: "Investigation opened",
      message: `Case opened from ${report.referenceNumber}.`,
    });
    if (outcome.id) {
      router.push(`/police/${outcome.id}`);
    } else {
      await reload();
    }
  }

  return (
    <PoliceGuard
      requiredPermission="police:guest:view"
      breadcrumbs={[
        { label: "Traffic Police", href: "/police" },
        { label: "Guest Reports" },
      ]}
    >
      <div className="space-y-5">
        <PageHeader
          title="Public guest accident reports"
          description="Triage roadside reports submitted via /guest-report and open official Traffic Police investigations. Enter involved plate numbers to link relevant insurers automatically (reports stay hidden until permitted)."
          badge={
            <StatusBadge
              status={`${reports.length} reports`}
              tone="neutral"
              showIcon={false}
            />
          }
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        <section className={`${panel} flex flex-wrap items-end justify-between gap-3 p-4`}>
          <SelectDropdown
            className="w-60"
            label="Guest report status"
            value={statusFilter}
            options={[
              { value: "NEW", label: "New (unconverted)" },
              { value: "REVIEWING", label: "Reviewing" },
              { value: "CONVERTED", label: "Converted to investigation" },
              { value: "ALL", label: "All statuses" },
            ]}
            onChange={(event) => setStatusFilter(event.target.value)}
          />
          <Button variant="outline" size="sm" onClick={() => void reload()}>
            Refresh queue
          </Button>
        </section>

        {loading ? (
          <PageLoader label="Loading guest accident reports..." />
        ) : reports.length === 0 ? (
          <EmptyState
            title="No guest accident reports"
            description="Public reports submitted via /guest-report appear here for Traffic Police triage."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((report) => {
              const photoUrl = photoUrls[report.id];
              return (
                <article key={report.id} className={`${panel} space-y-3 p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-primary">
                        {report.referenceNumber}
                      </p>
                      <h2 className="text-base font-semibold text-midnight">
                        {report.location}
                      </h2>
                      <p className="text-xs text-navy/65">
                        Reported by {report.reporterName} ({report.reporterPhone}) ·
                        Accident date{" "}
                        {formatDisplayDate(report.accidentDate.slice(0, 10))}
                      </p>
                    </div>
                    <StatusBadge status={report.status} showDot />
                  </div>

                  <p className="text-sm text-navy/85">{report.description}</p>

                  {report.hasPhoto ? (
                    <div className="space-y-2">
                      {photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photoUrl}
                          alt={`Accident scene for ${report.referenceNumber}`}
                          className="max-h-64 rounded-md border border-navy/15 object-contain"
                        />
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={photoLoadingId === report.id}
                          onClick={() => void handlePreviewPhoto(report.id)}
                        >
                          View scene photo
                        </Button>
                      )}
                    </div>
                  ) : null}

                  {report.policeInvestigation ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-navy/10 bg-mist/60 px-3 py-2 text-sm">
                      <span>
                        Linked to investigation{" "}
                        <strong className="font-mono">
                          {report.policeInvestigation.referenceNumber}
                        </strong>{" "}
                        ({report.policeInvestigation.status})
                      </span>
                      <Link
                        href={`/police/${report.policeInvestigation.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        Open investigation
                      </Link>
                    </div>
                  ) : (
                    <div className="grid gap-3 pt-1 md:grid-cols-12 md:items-end">
                      <TextInput
                        className="md:col-span-8"
                        label="Involved vehicle plate numbers (optional, comma-separated)"
                        placeholder="e.g. AA-12345, OR-99812"
                        value={platesById[report.id] ?? ""}
                        onChange={(event) =>
                          setPlatesById((prev) => ({
                            ...prev,
                            [report.id]: event.target.value,
                          }))
                        }
                      />
                      <div className="md:col-span-4 flex justify-end">
                        <Button
                          variant="primary"
                          loading={openingId === report.id}
                          onClick={() => void handleOpenInvestigation(report)}
                        >
                          Open investigation
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PoliceGuard>
  );
}
