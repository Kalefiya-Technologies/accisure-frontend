"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { rsifsCases } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsCasesPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    rsifsCases()
      .then(setRows)
      .catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Cases" }]}>
      <div className="space-y-5">
        <PageHeader title="Compensation cases" description="Eligibility, assessment, approval, and payment tracking for registered RSIFS claims." />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <div className={`${panel} divide-y divide-navy/10`}>
          {rows.map((row) => (
            <Link key={String(row.id)} href={`/rsifs/cases/${row.id}`} className="block p-4 hover:bg-mist">
              <p className="font-semibold text-navy">{String(row.referenceNumber)}</p>
              <p className="text-sm text-navy/70">{String(row.claimType)} · {String(row.status)}</p>
            </Link>
          ))}
          {rows.length === 0 && !error ? <p className="p-4 text-sm text-navy/60">No compensation cases yet.</p> : null}
        </div>
      </div>
    </RsifsGuard>
  );
}
