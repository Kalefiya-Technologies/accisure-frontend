"use client";

import { useSyncExternalStore } from "react";
import {
  DataTable,
  type DataTableColumn,
  PageHeader,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { garageRepairsByStatusForIds, linkedGarage } from "@/app/lib/garage-portal";
import { isGarageSupplierSession } from "@/app/lib/nest-fetch";
import type { RepairJob } from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  readGarageSupplier,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

export default function GarageCompletedPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const garageIds = isSupplier
    ? (supplier?.partnerships ?? []).map((p) => p.garageId)
    : garage
      ? [garage.id]
      : [];
  const rows = garageIds.length
    ? garageRepairsByStatusForIds(workflow, garageIds, "Completed")
    : [];

  const columns: DataTableColumn<RepairJob>[] = [
    {
      key: "id",
      header: "Repair",
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{row.id}</p>
          <p className="text-xs text-navy/55">{row.claimId}</p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.vehicle}</p>
          <p className="text-xs text-navy/65">{row.damageSummary}</p>
        </div>
      ),
    },
    {
      key: "completed",
      header: "Completed",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {row.updatedAt ? new Date(row.updatedAt).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      key: "note",
      header: "Completion report",
      render: (row) => (
        <span className="text-sm text-navy/75">
          {row.completionReport || row.progressNotes || "—"}
        </span>
      ),
    },
  ];

  return (
    <GarageGuard requiredPermission="repair:manage" breadcrumbs={[{ label: "Completed Repairs" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Completed Repairs"
          description="Finished jobs from your garage. Insurer settlement remains on the company side."
        />

        {!isSupplier && !garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Link a garage profile to see completed repairs.
          </p>
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No completed repairs"
            emptyDescription="Completed work from Active Repairs appears here."
          />
        )}
      </div>
    </GarageGuard>
  );
}
