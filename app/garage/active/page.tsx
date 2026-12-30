"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  createGarageAdditionalRepairRequest,
  downloadGarageAdditionalRepairEvidence,
  formatEnumLabel,
  recordGarageRepairProgress,
  triggerBlobDownload,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import { garageRepairsByStatusForIds, linkedGarage } from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  finishRepair,
  readGarageSupplier,
  readWorkflow,
  saveRepairProgress,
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

export default function GarageActivePage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const garageIds = isSupplier
    ? (supplier?.partnerships ?? []).map((p) => p.garageId)
    : garage
      ? [garage.id]
      : [];
  const rows = (
    garageIds.length ? garageRepairsByStatusForIds(workflow, garageIds, "In Progress") : []
  ) as RepairWithBackendMeta[];

  const [selectedId, setSelectedId] = useState("");
  const [note, setNote] = useState("");
  const [progressFile, setProgressFile] = useState<File | null>(null);
  const [extraForm, setExtraForm] = useState({
    description: "",
    additionalCost: "",
    estimatedExtraDays: "",
    evidenceNotes: "",
  });
  const [extraFile, setExtraFile] = useState<File | null>(null);
  const [completionReport, setCompletionReport] = useState("");
  const [finalInvoice, setFinalInvoice] = useState("");
  const [supportingEvidence, setSupportingEvidence] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  async function onProgress(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      if (isSupplier) {
        await recordGarageRepairProgress(selected.id, note, progressFile);
        await syncRepairsFromServer();
      } else {
        const result = await saveRepairProgress(selected.id, note);
        if (!result.ok) throw new Error(result.error);
      }
      setNote("");
      setProgressFile(null);
      showToast({ type: "success", title: "Progress updated", message: selected.workOrderNumber || selected.id });
    } catch (caught) {
      showToast({ type: "error", title: "Update failed", message: nestErrorMessage(caught) });
    } finally {
      setBusy(false);
    }
  }

  async function onRequestExtra(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await createGarageAdditionalRepairRequest(selected.id, {
        description: extraForm.description.trim(),
        additionalCost: extraForm.additionalCost.trim(),
        estimatedExtraDays: extraForm.estimatedExtraDays
          ? Number(extraForm.estimatedExtraDays)
          : undefined,
        evidenceNotes: extraForm.evidenceNotes.trim(),
        evidence: extraFile,
      });
      setExtraForm({ description: "", additionalCost: "", estimatedExtraDays: "", evidenceNotes: "" });
      setExtraFile(null);
      await syncRepairsFromServer();
      showToast({
        type: "success",
        title: "Authorization requested",
        message: "Proceed with additional work only after the insurer approves this request.",
      });
    } catch (caught) {
      showToast({ type: "error", title: "Request failed", message: nestErrorMessage(caught) });
    } finally {
      setBusy(false);
    }
  }

  async function onComplete(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    const result = await finishRepair(selected.id, {
      completionReport,
      finalInvoice,
      supportingEvidence,
    });
    setBusy(false);
    if (!result.ok) {
      showToast({ type: "error", title: "Could not complete", message: result.error });
      return;
    }
    setCompletionReport("");
    setFinalInvoice("");
    setSupportingEvidence("");
    showToast({ type: "success", title: "Completion submitted", message: "Sent to insurer for review." });
  }

  async function onDownloadEvidence(requestId: string, fileName: string) {
    try {
      const blob = await downloadGarageAdditionalRepairEvidence(requestId);
      triggerBlobDownload(blob, fileName);
    } catch (caught) {
      showToast({ type: "error", title: "Download failed", message: nestErrorMessage(caught) });
    }
  }

  const columns: DataTableColumn<RepairWithBackendMeta>[] = [
    {
      key: "id",
      header: "Work Order",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
          <p className="font-mono text-xs font-bold text-primary">
            {row.workOrderNumber || row.id.slice(0, 8)}
          </p>
          <p className="text-xs text-navy/55">{row.claimReference || row.claimId}</p>
        </button>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.vehicle}</p>
          <p className="text-xs font-mono text-navy/70">
            Authorized: ETB {row.authorizedAmount || row.estimateAmount || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Work Order Status",
      render: (row) => (
        <StatusBadge
          status={formatEnumLabel(row.workOrderStatus ?? "REPAIR_IN_PROGRESS")}
          showDot
        />
      ),
    },
  ];

  return (
    <GarageGuard requiredPermission="repair:manage" breadcrumbs={[{ label: "Active Repairs" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Active Repairs & Additional Authorizations"
          description="Record progress with evidence, request authorization before adding cost, and submit completion for insurer review."
        />

        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No active repairs"
          emptyDescription="Start an awarded work order to move it here."
        />

        {selected ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <form onSubmit={onProgress} className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">
                  Progress update · {selected.workOrderNumber || selected.id.slice(0, 8)}
                </h2>
                <TextArea
                  label="Progress note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  required
                />
                {isSupplier ? (
                  <label className="block space-y-1 text-xs font-medium text-navy">
                    <span>Repair evidence (optional PDF/JPG/PNG)</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) => setProgressFile(event.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-navy/75"
                    />
                  </label>
                ) : null}
                <Button type="submit" loading={busy}>Post update</Button>
              </form>

              {isSupplier ? (
                <form onSubmit={onRequestExtra} className={`${panel} space-y-3 p-5`}>
                  <h2 className="text-sm font-semibold text-navy">
                    Request additional repair authorization
                  </h2>
                  <TextArea
                    label="Additional damage description"
                    value={extraForm.description}
                    onChange={(event) =>
                      setExtraForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    rows={2}
                    required
                  />
                  <TextInput
                    label="Additional cost (ETB)"
                    value={extraForm.additionalCost}
                    onChange={(event) =>
                      setExtraForm((prev) => ({ ...prev, additionalCost: event.target.value }))
                    }
                    required
                  />
                  <TextInput
                    label="Estimated extra days"
                    type="number"
                    value={extraForm.estimatedExtraDays}
                    onChange={(event) =>
                      setExtraForm((prev) => ({ ...prev, estimatedExtraDays: event.target.value }))
                    }
                  />
                  <label className="block space-y-1 text-xs font-medium text-navy">
                    <span>Supporting photo/file</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) => setExtraFile(event.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-navy/75"
                    />
                  </label>
                  <Button type="submit" variant="outline" loading={busy}>
                    Submit request
                  </Button>
                </form>
              ) : null}

              <form onSubmit={onComplete} className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">
                  Submit completion for review
                </h2>
                <TextArea
                  label="Completion report"
                  value={completionReport}
                  onChange={(event) => setCompletionReport(event.target.value)}
                  rows={2}
                  required
                />
                <TextInput
                  label="Final invoice reference"
                  value={finalInvoice}
                  onChange={(event) => setFinalInvoice(event.target.value)}
                  required
                />
                <TextInput
                  label="Supporting evidence summary"
                  value={supportingEvidence}
                  onChange={(event) => setSupportingEvidence(event.target.value)}
                  required
                />
                <Button type="submit" loading={busy}>Submit completion</Button>
              </form>
            </div>

            {isSupplier && (selected.progressUpdates ?? []).length > 0 ? (
              <section className={`${panel} space-y-2 p-5`}>
                <h3 className="text-sm font-semibold text-navy">Progress History</h3>
                <ul className="space-y-2 text-xs">
                  {(selected.progressUpdates ?? []).map((u) => (
                    <li key={u.id} className="rounded-lg border border-navy/10 p-3">
                      <p className="font-semibold text-navy">
                        {new Date(u.createdAt).toLocaleString()}
                        {u.status ? ` · ${formatEnumLabel(u.status)}` : ""}
                      </p>
                      <p className="mt-0.5 text-navy/80">{u.notes}</p>
                      {u.evidenceName ? (
                        <p className="mt-0.5 text-navy/55">Evidence: {u.evidenceName}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {isSupplier && (selected.additionalRepairRequests ?? []).length > 0 ? (
              <section className={`${panel} space-y-2 p-5`}>
                <h3 className="text-sm font-semibold text-navy">Additional Repair Requests</h3>
                <ul className="space-y-2 text-xs">
                  {(selected.additionalRepairRequests ?? []).map((req) => (
                    <li
                      key={req.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-navy/10 p-3"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-navy">
                          {req.description} — ETB {req.additionalCost}
                        </p>
                        {req.decisionNote ? (
                          <p className="text-navy/70">Insurer note: {req.decisionNote}</p>
                        ) : null}
                        {req.evidenceFileName ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void onDownloadEvidence(req.id, req.evidenceFileName!)
                            }
                          >
                            Download {req.evidenceFileName}
                          </Button>
                        ) : null}
                      </div>
                      <StatusBadge status={formatEnumLabel(req.status)} showDot />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
    </GarageGuard>
  );
}
