"use client";

import { useSyncExternalStore } from "react";
import {
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  garageQuoteLabel,
  garageSubmittedQuotes,
  linkedGarage,
} from "@/app/lib/garage-portal";
import type { GarageQuote } from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageQuotationsPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);
  const rows = garage ? garageSubmittedQuotes(workflow, garage.id) : [];

  const columns: DataTableColumn<GarageQuote>[] = [
    {
      key: "id",
      header: "Quotation",
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{row.id}</p>
          <p className="text-xs text-navy/55">{row.repairId}</p>
        </div>
      ),
    },
    {
      key: "repairCost",
      header: "Repair cost",
      render: (row) => <span className="font-semibold text-navy">{row.repairCost}</span>,
    },
    {
      key: "laborCost",
      header: "Labor",
      render: (row) => <span className="text-sm text-navy/75">{row.laborCost}</span>,
    },
    {
      key: "eta",
      header: "ETA",
      render: (row) => (
        <span className="text-sm text-navy/75">{row.estimatedCompletionTime}</span>
      ),
    },
    {
      key: "decision",
      header: "Status",
      render: (row) => (
        <StatusBadge status={garageQuoteLabel(workflow, row)} showDot />
      ),
    },
  ];

  return (
    <GarageGuard breadcrumbs={[{ label: "Submitted Quotations" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Submitted Quotations"
          description="Quotes your garage has sent on open repair opportunities. Award decisions are made by the insurer."
        />

        {!garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Link a garage profile to see submitted quotations.
          </p>
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No quotations yet"
            emptyDescription="Submit a quote from Repair Opportunities."
          />
        )}
      </div>
    </GarageGuard>
  );
}
