"use client";

import { useMemo, useState } from "react";
import {
  Button,
  DataTable,
  DataTableColumn,
  DatePicker,
  SelectDropdown,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  accidentHotspots,
  buildReportRows,
  reportToCsv,
  reportToPrintableHtml,
  type ReportKind,
} from "@/app/lib/operational-reports-core";
import { EMPTY_WORKFLOW, type StaffWorkflowState } from "@/app/lib/staff-workflow-core";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";

const KIND_OPTIONS = [
  { value: "accidents", label: "Accident report" },
  { value: "claims", label: "Claim report" },
  { value: "financial", label: "Financial report" },
  { value: "repairs", label: "Repair report" },
];

function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportsModule({
  workflow,
}: {
  workflow: StaffWorkflowState;
}) {
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const [kind, setKind] = useState<ReportKind>("accidents");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");

  const rows = useMemo(
    () =>
      buildReportRows(kind, state, workflow ?? EMPTY_WORKFLOW, {
        from: from || undefined,
        to: to || undefined,
        status: status || undefined,
      }),
    [kind, state, workflow, from, to, status]
  );
  const hotspots = useMemo(() => accidentHotspots(state), [state]);

  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    { key: "id", header: "ID", render: (row) => row.id },
    { key: "name", header: "Name", render: (row) => row.name },
    { key: "status", header: "Status", render: (row) => row.status },
    { key: "date", header: "Date", render: (row) => row.date },
    { key: "metric", header: "Metric", render: (row) => row.metric },
  ];

  return (
    <div className="space-y-5">
      <section className={`${panel} grid gap-3 p-4 md:grid-cols-4`}>
        <SelectDropdown
          label="Report type"
          value={kind}
          options={KIND_OPTIONS}
          onChange={(event) => setKind(event.target.value as ReportKind)}
        />
        <DatePicker
          label="From"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <DatePicker
          label="To"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
        <SelectDropdown
          label="Status"
          value={status}
          options={[
            { value: "", label: "All statuses" },
            ...[...new Set(rows.map((row) => row.status))].map((value) => ({
              value,
              label: value,
            })),
          ]}
          onChange={(event) => setStatus(event.target.value)}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadText(`${kind}-report.csv`, reportToCsv(rows), "text/csv")
          }
        >
          Export CSV
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const html = reportToPrintableHtml(`${kind} report`, rows);
            downloadText(`${kind}-report.pdf.html`, html, "text/html");
            const popup = window.open("", "_blank");
            if (popup) {
              popup.document.write(html);
              popup.document.close();
              popup.focus();
              popup.print();
            }
          }}
        >
          Export PDF
        </Button>
      </div>

      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No report rows"
        emptyDescription="Records created in operations will appear in this report."
      />

      <section className={`${panel} space-y-3 p-5`}>
        <h2 className="text-sm font-semibold text-midnight">
          Accident hotspots
        </h2>
        {hotspots.length === 0 ? (
          <p className="text-sm text-navy/70">
            Hotspot maps populate after accidents with a city or GPS are
            registered.
          </p>
        ) : (
          <ul className="space-y-2">
            {hotspots.map((spot) => (
              <li
                key={spot.key}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>
                  {spot.city}, {spot.region}
                  {spot.latitude != null && spot.longitude != null
                    ? ` · ${spot.latitude}, ${spot.longitude}`
                    : ""}
                </span>
                <span className="font-mono text-xs">{spot.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
