"use client";

import { Suspense } from "react";
import Link from "next/link";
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
import type { Accident } from "@/app/lib/insurance-ops-types";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";

export function CustomerAccidentsContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);

  const rows = state.accidents
    .filter(
      (accident) =>
        accident.reportingCustomerId === customerId ||
        accident.involvedVehicles.some(
          (vehicle) => vehicle.ownerCustomerId === customerId
        )
    )
    .slice()
    .sort(
      (a, b) =>
        b.accidentDate.localeCompare(a.accidentDate) ||
        a.referenceNumber.localeCompare(b.referenceNumber)
    );

  const columns: DataTableColumn<Accident>[] = [
    {
      key: "id",
      header: "Accident",
      render: (row) => (
        <Link
          href={`/accidents/${row.id}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.referenceNumber}
        </Link>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      render: (row) => (
        <span className="text-sm text-slate-900">{row.description}</span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (row) => (
        <span className="text-sm">{formatDisplayDate(row.accidentDate)}</span>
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
            Accident records linked to this customer as reporter or vehicle owner.
          </p>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle className="h-6 w-6" />}
            title="No accidents recorded"
            description="Accidents registered for this customer will appear here."
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No accidents recorded"
            emptyDescription="Accidents registered for this customer will appear here."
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
