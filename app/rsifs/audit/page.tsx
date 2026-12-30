"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { rsifsAudit } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsAuditPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    rsifsAudit()
      .then(setRows)
      .catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Audit" }]}>
      <div className="space-y-5">
        <PageHeader title="RSIFS audit log" description="Append-only history of referrals, assessments, approvals, formulas, and payments." />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <div className={`${panel} divide-y divide-navy/10`}>
          {rows.map((row) => (
            <div key={String(row.id)} className="p-4 text-sm">
              <p className="font-semibold text-navy">{String(row.action)}</p>
              <p className="text-navy/70">{String(row.summary)}</p>
              <p className="text-xs text-navy/50">{String(row.createdAt)}</p>
            </div>
          ))}
        </div>
      </div>
    </RsifsGuard>
  );
}
