"use client";

import { useEffect, useState } from "react";
import { AlertBanner, Button, PageHeader, SelectDropdown, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { rsifsReports, rsifsReportsCsv } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

function queryString(from: string, to: string, status: string, claimType: string) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (status) params.set("status", status);
  if (claimType) params.set("claimType", claimType);
  const value = params.toString();
  return value ? `?${value}` : "";
}

export default function RsifsReportsPage() {
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [claimType, setClaimType] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setReport(await rsifsReports(queryString(from, to, status, claimType)));
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Reports" }]}>
      <div className="space-y-5">
        <PageHeader title="RSIFS reports" description="Referral, case, assessment, approval, payment, and formula summaries for this organization." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
          <TextInput label="From" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <TextInput label="To" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          <SelectDropdown
            label="Case status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={[
              { value: "", label: "All statuses" },
              { value: "ELIGIBILITY_REVIEW", label: "Eligibility review" },
              { value: "ASSESSMENT_PENDING", label: "Assessment pending" },
              { value: "SUBMITTED_FOR_APPROVAL", label: "Submitted for approval" },
              { value: "PAYMENT_PENDING", label: "Payment pending" },
              { value: "PAID", label: "Paid" },
              { value: "INELIGIBLE", label: "Ineligible" },
              { value: "REJECTED", label: "Rejected" },
            ]}
          />
          <SelectDropdown
            label="Claim type"
            value={claimType}
            onChange={(event) => setClaimType(event.target.value)}
            options={[
              { value: "", label: "All claim types" },
              { value: "INJURY", label: "Injury" },
              { value: "DEATH", label: "Death" },
            ]}
          />
          <Button onClick={() => reload().catch((caught) => setError(nestErrorMessage(caught)))}>Apply filters</Button>
        </section>
        <Button
          onClick={() =>
            rsifsReportsCsv(queryString(from, to, status, claimType))
              .then((blob) => {
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "rsifs-report.csv";
                link.click();
                URL.revokeObjectURL(url);
              })
              .catch((caught) => setError(nestErrorMessage(caught)))
          }
        >
          Export CSV
        </Button>
        <pre className={`${panel} overflow-auto p-5 text-xs`}>{report ? JSON.stringify(report, null, 2) : "Loading report..."}</pre>
      </div>
    </RsifsGuard>
  );
}
