"use client";

import { useSyncExternalStore } from "react";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { garageRepairsByStatus, linkedGarage } from "@/app/lib/garage-portal";
import type { RepairJob } from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  beginAssignedRepair,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageAwardedPage() {
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const { currentUser } = useAuth();
  const garage = linkedGarage(workflow, currentUser?.id);
  const rows = garage
    ? garageRepairsByStatus(workflow, garage.id, "Awarded")
    : [];

  async function startWork(repairId: string) {
    const result = await beginAssignedRepair(repairId);
    if (!result.ok) {
      showToast({ type: "error", title: "Could not start work", message: result.error });
      return;
    }
    showToast({ type: "success", title: "Repair marked in progress", message: repairId });
  }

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
      key: "actions",
      header: "Actions",
      render: (row) => (
        <Button type="button" size="sm" onClick={() => startWork(row.id)}>
          Start repair
        </Button>
      ),
    },
  ];

  return (
    <GarageGuard breadcrumbs={[{ label: "Awarded Repairs" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Awarded Repairs"
          description="Jobs awarded to your garage. Start work when you are ready to begin the repair."
        />

        {!garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Link a garage profile to see awarded repairs.
          </p>
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No awarded repairs"
            emptyDescription="When an insurer selects your quotation, the job appears here."
          />
        )}
      </div>
    </GarageGuard>
  );
}
