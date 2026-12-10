"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FileWarning } from "lucide-react";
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
import type { Claim } from "@/app/lib/insurance-ops-types";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";

export function CustomerClaimsContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);

  const rows = state.claims
    .filter((claim) => claim.customerId === customerId)
    .slice()
    .sort(
      (a, b) =>
        b.submittedAt.localeCompare(a.submittedAt) ||
        a.referenceNumber.localeCompare(b.referenceNumber)
    );

  const columns: DataTableColumn<Claim>[] = [
    {
      key: "referenceNumber",
      header: "Claim number",
      render: (row) => (
        <Link
          href={`/claims/${row.id}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.referenceNumber}
        </Link>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (row) => (
        <span className="text-sm text-slate-900">{row.description}</span>
      ),
    },
    {
      key: "submittedAt",
      header: "Submitted",
      render: (row) => (
        <span className="text-sm">{formatDisplayDate(row.submittedAt)}</span>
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
      <section aria-labelledby="claims-heading" className="space-y-4">
        <div>
          <h2
            id="claims-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Claims
          </h2>
          <p className="text-sm text-slate-600">
            Insurance claims linked to this customer.
          </p>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<FileWarning className="h-6 w-6" />}
            title="No claims recorded"
            description="Claims linked to this customer will appear here."
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No claims recorded"
            emptyDescription="Claims linked to this customer will appear here."
          />
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerClaimsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer claims..." />}>
      <CustomerClaimsContent />
    </Suspense>
  );
}
