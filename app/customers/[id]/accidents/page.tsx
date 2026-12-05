"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  DataTable,
  DataTableColumn,
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

type AccidentRef = InsuranceOpsState["accidentRefs"][number];

export function CustomerAccidentsContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { state } = useInsuranceOps();

  const rows = state.accidentRefs
    .filter((accident) => accident.customerId === customerId)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

  const columns: DataTableColumn<AccidentRef>[] = [
    {
      key: "id",
      header: "Accident ID",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-blue-700">
          {row.id}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      render: (row) => (
        <span className="text-sm text-slate-900">{row.summary}</span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (row) => (
        <span className="text-sm">{formatDisplayDate(row.date)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
  ];

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="accidents-heading" className="space-y-4">
        <div>
          <h2
            id="accidents-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Accidents
          </h2>
          <p className="text-sm text-slate-600">
            Related accident references for this customer. Full accident
            management lives in later modules.
          </p>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle className="h-6 w-6" />}
            title="No accidents recorded"
            description="Accident references linked to this customer will appear here."
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No accidents recorded"
            emptyDescription="Accident references linked to this customer will appear here."
          />
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerAccidentsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer accidents..." />}>
      <CustomerAccidentsContent />
    </Suspense>
  );
}
