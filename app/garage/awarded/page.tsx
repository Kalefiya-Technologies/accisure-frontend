"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  acceptGarageWorkOrder,
  awaitVehicleGarageWorkOrder,
  declineGarageWorkOrder,
  formatEnumLabel,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import { garageRepairsByStatusForIds, linkedGarage } from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  beginAssignedRepair,
  readGarageSupplier,
  readWorkflow,
  subscribeWorkflow,
  syncRepairsFromServer,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

export default function GarageAwardedPage() {
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const { currentUser } = useAuth();
  const garage = linkedGarage(workflow, currentUser?.id);
  const [declineReasons, setDeclineReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const garageIds = isSupplier
    ? (supplier?.partnerships ?? []).map((p) => p.garageId)
    : garage
      ? [garage.id]
      : [];
  const rows = (
    garageIds.length ? garageRepairsByStatusForIds(workflow, garageIds, "Awarded") : []
  ) as RepairWithBackendMeta[];

  async function runAction(repairId: string, label: string, fn: () => Promise<unknown>) {
    setBusyId(repairId);
    try {
      await fn();
      await syncRepairsFromServer();
      showToast({ type: "success", title: label, message: repairId });
    } catch (caught) {
      showToast({ type: "error", title: "Action failed", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function startWork(repairId: string) {
    setBusyId(repairId);
    const result = await beginAssignedRepair(repairId);
    setBusyId(null);
    if (!result.ok) {
      showToast({ type: "error", title: "Could not start work", message: result.error });
      return;
    }
    showToast({ type: "success", title: "Repair in progress", message: repairId });
  }

  const columns: DataTableColumn<RepairWithBackendMeta>[] = [
    {
      key: "id",
      header: "Work Order",
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">
            {row.workOrderNumber || row.id.slice(0, 8)}
          </p>
          <p className="text-xs text-navy/55">
            {row.insurerName ? `${row.insurerName} · ` : ""}
            {row.claimReference || row.claimId}
          </p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & Authorized Scope",
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-navy">{row.vehicle}</p>
          <p className="text-xs text-navy/65">{row.damageSummary}</p>
          <p className="text-xs font-mono text-navy/80">
            Authorized: ETB {row.authorizedAmount || row.estimateAmount || "—"}
            {row.expectedCompletionDate ? ` · Due ${row.expectedCompletionDate}` : ""}
          </p>
          {row.authorizedConditions ? (
            <p className="text-xs text-navy/60">Conditions: {row.authorizedConditions}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge
          status={formatEnumLabel(row.workOrderStatus ?? "ISSUED")}
          showDot
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {isSupplier && (!row.workOrderStatus || row.workOrderStatus === "ISSUED") ? (
              <Button
                type="button"
                size="sm"
                loading={busyId === row.id}
                onClick={() =>
                  void runAction(row.id, "Work order accepted", () =>
                    acceptGarageWorkOrder(row.id)
                  )
                }
              >
                Accept WO
              </Button>
            ) : null}
            {isSupplier && row.workOrderStatus === "ACCEPTED" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyId === row.id}
                onClick={() =>
                  void runAction(row.id, "Marked awaiting vehicle", () =>
                    awaitVehicleGarageWorkOrder(row.id)
                  )
                }
              >
                Awaiting vehicle
              </Button>
            ) : null}
            {row.workOrderStatus !== "DECLINED" ? (
              <Button
                type="button"
                size="sm"
                loading={busyId === row.id}
                onClick={() => void startWork(row.id)}
              >
                Start repair
              </Button>
            ) : null}
          </div>
          {isSupplier && (!row.workOrderStatus || row.workOrderStatus === "ISSUED") ? (
            <div className="flex items-end gap-2">
              <TextInput
                label="Decline reason"
                value={declineReasons[row.id] ?? ""}
                onChange={(event) =>
                  setDeclineReasons((prev) => ({ ...prev, [row.id]: event.target.value }))
                }
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyId === row.id}
                onClick={() => {
                  const reason = (declineReasons[row.id] ?? "").trim();
                  if (!reason) {
                    showToast({ type: "error", title: "Reason required", message: "Enter a decline reason." });
                    return;
                  }
                  void runAction(row.id, "Work order declined", () =>
                    declineGarageWorkOrder(row.id, reason)
                  );
                }}
              >
                Decline
              </Button>
            </div>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <GarageGuard requiredPermission="repair:manage" breadcrumbs={[{ label: "Awarded Work Orders" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Awarded Repair Work Orders"
          description="Accept or decline issued repair work orders, mark vehicle receipt, and start authorized repairs."
        />

        {!isSupplier && !garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Link a garage profile to see awarded repairs.
          </p>
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No awarded work orders"
            emptyDescription="Issued work orders appear here after an insurer awards a tender."
          />
        )}
      </div>
    </GarageGuard>
  );
}
