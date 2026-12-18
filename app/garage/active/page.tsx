"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { garageRepairsByStatus, linkedGarage } from "@/app/lib/garage-portal";
import type { RepairJob } from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  finishRepair,
  readWorkflow,
  saveRepairProgress,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageActivePage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);
  const rows = garage
    ? garageRepairsByStatus(workflow, garage.id, "In Progress")
    : [];
  const [selectedId, setSelectedId] = useState("");
  const [note, setNote] = useState("");
  const [completionReport, setCompletionReport] = useState("");
  const [finalInvoice, setFinalInvoice] = useState("");
  const [supportingEvidence, setSupportingEvidence] = useState("");

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  async function onProgress(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const result = await saveRepairProgress(selected.id, note);
    if (!result.ok) {
      showToast({ type: "error", title: "Update failed", message: result.error });
      return;
    }
    setNote("");
    showToast({ type: "success", title: "Progress updated", message: selected.id });
  }

  async function onComplete(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const result = await finishRepair(selected.id, {
      completionReport,
      finalInvoice,
      supportingEvidence,
    });
    if (!result.ok) {
      showToast({ type: "error", title: "Could not complete", message: result.error });
      return;
    }
    setCompletionReport("");
    setFinalInvoice("");
    setSupportingEvidence("");
    showToast({ type: "success", title: "Repair completed", message: selected.id });
  }

  const columns: DataTableColumn<RepairJob>[] = [
    {
      key: "id",
      header: "Repair",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
          <p className="font-mono text-xs font-bold text-primary">{row.id}</p>
          <p className="text-xs text-navy/55">{row.claimId}</p>
        </button>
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
      key: "progress",
      header: "Last update",
      render: (row) => (
        <span className="text-xs text-navy/65 whitespace-pre-line">
          {row.progressNotes || "No progress notes yet"}
        </span>
      ),
    },
  ];

  return (
    <GarageGuard breadcrumbs={[{ label: "Active Repairs" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Active Repairs"
          description="In-progress jobs assigned to your garage. Post updates and mark completion when work is done."
        />

        {!garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Link a garage profile to manage active repairs.
          </p>
        ) : (
          <>
            <DataTable
              data={rows}
              columns={columns}
              keyExtractor={(row) => row.id}
              emptyTitle="No active repairs"
              emptyDescription="Start an awarded repair to move it here."
            />

            {selected ? (
              <div className="grid gap-4 lg:grid-cols-2">
                <form onSubmit={onProgress} className={`${panel} space-y-3 p-5`}>
                  <h2 className="text-sm font-semibold text-navy">
                    Progress update · {selected.id}
                  </h2>
                  <TextArea
                    label="Progress note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                    required
                  />
                  <Button type="submit">Post update</Button>
                </form>
                <form onSubmit={onComplete} className={`${panel} space-y-3 p-5`}>
                  <h2 className="text-sm font-semibold text-navy">
                    Complete repair · {selected.id}
                  </h2>
                  <TextArea
                    label="Completion report"
                    value={completionReport}
                    onChange={(event) => setCompletionReport(event.target.value)}
                    rows={3}
                    required
                  />
                  <TextInput
                    label="Final invoice"
                    value={finalInvoice}
                    onChange={(event) => setFinalInvoice(event.target.value)}
                    required
                  />
                  <TextInput
                    label="Supporting evidence"
                    value={supportingEvidence}
                    onChange={(event) => setSupportingEvidence(event.target.value)}
                    required
                  />
                  <Button type="submit">Mark completed</Button>
                </form>
              </div>
            ) : null}
          </>
        )}
      </div>
    </GarageGuard>
  );
}
