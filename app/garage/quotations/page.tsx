"use client";

import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/app/context/AuthContext";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import {
  formatEnumLabel,
  withdrawGarageRepairQuote,
  type QuoteWithMeta,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import {
  garageQuoteLabel,
  garageSubmittedQuotesForIds,
  linkedGarage,
} from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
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

export default function GarageQuotationsPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const [busyId, setBusyId] = useState<string | null>(null);
  const garageIds = isSupplier
    ? (supplier?.partnerships ?? []).map((p) => p.garageId)
    : garage
      ? [garage.id]
      : [];
  const rows = (
    garageIds.length ? garageSubmittedQuotesForIds(workflow, garageIds) : []
  ) as QuoteWithMeta[];

  async function onWithdraw(repairId: string) {
    setBusyId(repairId);
    try {
      await withdrawGarageRepairQuote(repairId);
      await syncRepairsFromServer();
      showToast({ type: "success", title: "Quotation withdrawn", message: "Updated before evaluation." });
    } catch (caught) {
      showToast({ type: "error", title: "Could not withdraw", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  const columns: DataTableColumn<QuoteWithMeta>[] = [
    {
      key: "id",
      header: "Tender / Version",
      render: (row) => {
        const repair = workflow.repairs.find((r) => r.id === row.repairId) as RepairWithBackendMeta | undefined;
        return (
          <div>
            <p className="font-mono text-xs font-bold text-primary">
              {repair?.tenderReference || row.repairId.slice(0, 8)}
            </p>
            <p className="text-xs text-navy/55">
              v{row.version ?? 1} · {repair?.insurerName || ""}
            </p>
          </div>
        );
      },
    },
    {
      key: "breakdown",
      header: "Breakdown (ETB)",
      render: (row) => (
        <div className="text-xs text-navy/80">
          <p>Parts {row.repairCost} · Labour {row.laborCost}</p>
          <p>
            Paint {row.paintingCost ?? "0.00"} · Other {row.otherCosts ?? "0.00"} · Tax {row.taxAmount ?? "0.00"}
          </p>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-navy">
          ETB {row.totalAmount ?? row.repairCost}
        </span>
      ),
    },
    {
      key: "quoteStatus",
      header: "Quote State",
      render: (row) => (
        <StatusBadge status={formatEnumLabel(row.status ?? "SUBMITTED")} showDot />
      ),
    },
    {
      key: "decision",
      header: "Tender Result",
      render: (row) => {
        const repair = workflow.repairs.find((r) => r.id === row.repairId) as RepairWithBackendMeta | undefined;
        const label = repair?.resultStatus
          ? formatEnumLabel(repair.resultStatus)
          : garageQuoteLabel(workflow, row);
        return (
          <div className="space-y-1">
            <StatusBadge status={label} showDot />
            {repair?.resultStatus === "NOT_SELECTED" && repair.nonSelectionReason ? (
              <p className="text-xs text-navy/60">{repair.nonSelectionReason}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => {
        const repair = workflow.repairs.find((r) => r.id === row.repairId) as RepairWithBackendMeta | undefined;
        const canWithdraw =
          isSupplier &&
          repair?.backendStatus === "QUOTE" &&
          !repair.closedForEvaluationAt &&
          !repair.cancelledAt &&
          row.status !== "WITHDRAWN";
        return canWithdraw ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={busyId === row.repairId}
            onClick={() => void onWithdraw(row.repairId)}
          >
            Withdraw
          </Button>
        ) : (
          <span className="text-xs text-navy/45">—</span>
        );
      },
    },
  ];

  return (
    <GarageGuard requiredPermission="quotation:manage" breadcrumbs={[{ label: "My Quotations" }]}>
      <div className="space-y-5">
        <PageHeader
          title="My Quotations & Tender Results"
          description="Only your own quotations and outcomes are visible. Competing quotations remain confidential to each insurer."
        />

        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No quotations yet"
          emptyDescription="Save a draft or submit a quotation from Tender Invitations."
        />
      </div>
    </GarageGuard>
  );
}
