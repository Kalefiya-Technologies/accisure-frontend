"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertBanner,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import {
  createGarageInvoice,
  downloadGarageInvoiceDocument,
  formatEnumLabel,
  listGarageInvoices,
  submitGarageInvoice,
  triggerBlobDownload,
  updateGarageInvoice,
  uploadGarageInvoiceDocument,
  type NestGarageInvoice,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function parseNum(value: string): number {
  const n = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function GarageInvoicesPage() {
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const [invoices, setInvoices] = useState<NestGarageInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    repairId: "",
    invoiceDate: new Date().toISOString().slice(0, 10),
    labourAmount: "",
    partsAmount: "",
    otherAuthorizedCosts: "0",
  });
  const [supportFiles, setSupportFiles] = useState<Record<string, File | null>>({});

  const invoiceableRepairs = (workflow.repairs as RepairWithBackendMeta[]).filter(
    (r) => r.backendStatus === "REVIEW" || r.backendStatus === "COMPLETED",
  );
  const selectedRepair = invoiceableRepairs.find((r) => r.id === form.repairId);
  const approvedTotal = selectedRepair
    ? Number(selectedRepair.authorizedAmount ?? selectedRepair.estimateAmount ?? 0)
    : 0;
  const totalAmount =
    parseNum(form.labourAmount) +
    parseNum(form.partsAmount) +
    parseNum(form.otherAuthorizedCosts);
  const amountDiff = approvedTotal > 0 ? totalAmount - approvedTotal : 0;
  const canSubmitForm = Boolean(editingId || form.repairId);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setInvoices(await listGarageInvoices());
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void listGarageInvoices()
      .then((rows) => {
        if (active) setInvoices(rows);
      })
      .catch((caught) => {
        if (active) setError(nestErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function onSave(submitNow: boolean) {
    setBusyId("form");
    try {
      if (editingId) {
        await updateGarageInvoice(editingId, {
          labourAmount: form.labourAmount,
          partsAmount: form.partsAmount,
          otherAuthorizedCosts: form.otherAuthorizedCosts,
        });
        if (submitNow) {
          await submitGarageInvoice(editingId);
        }
        setEditingId(null);
        showToast({
          type: "success",
          title: submitNow ? "Invoice resubmitted" : "Invoice updated",
          message: "Saved to database.",
        });
      } else {
        if (!form.repairId) throw new Error("Select an authorized repair work order.");
        await createGarageInvoice({
          repairId: form.repairId,
          invoiceDate: form.invoiceDate,
          labourAmount: form.labourAmount,
          partsAmount: form.partsAmount,
          otherAuthorizedCosts: form.otherAuthorizedCosts,
          submitNow,
        });
        showToast({
          type: "success",
          title: submitNow ? "Invoice submitted" : "Draft invoice created",
          message: `Total ETB ${totalAmount.toFixed(2)}`,
        });
      }
      setForm({
        repairId: "",
        invoiceDate: new Date().toISOString().slice(0, 10),
        labourAmount: "",
        partsAmount: "",
        otherAuthorizedCosts: "0",
      });
      await refresh();
    } catch (caught) {
      showToast({ type: "error", title: "Could not save invoice", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onSubmitExisting(id: string) {
    setBusyId(id);
    try {
      await submitGarageInvoice(id);
      await refresh();
      showToast({ type: "success", title: "Invoice submitted", message: "Sent to insurer finance review." });
    } catch (caught) {
      showToast({ type: "error", title: "Submit failed", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onUploadDoc(invoiceId: string) {
    const file = supportFiles[invoiceId];
    if (!file) return;
    setBusyId(invoiceId);
    try {
      await uploadGarageInvoiceDocument(invoiceId, file);
      setSupportFiles((prev) => ({ ...prev, [invoiceId]: null }));
      await refresh();
      showToast({ type: "success", title: "Document uploaded", message: file.name });
    } catch (caught) {
      showToast({ type: "error", title: "Upload failed", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onDownloadDoc(invoiceId: string, index: number, fileName: string) {
    try {
      const blob = await downloadGarageInvoiceDocument(invoiceId, index);
      triggerBlobDownload(blob, fileName);
    } catch (caught) {
      showToast({ type: "error", title: "Download failed", message: nestErrorMessage(caught) });
    }
  }

  const columns: DataTableColumn<NestGarageInvoice>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice / Work Order",
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{row.invoiceNumber}</p>
          <p className="text-xs text-navy/60">
            {row.insurerName} · WO {row.workOrderNumber || "—"}
          </p>
          <p className="text-xs text-navy/55">{row.vehicleLabel}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Total (ETB)",
      render: (row) => (
        <div className="text-xs">
          <p className="font-mono font-bold text-navy">{row.totalAmount}</p>
          <p className="text-navy/60">
            Labour {row.labourAmount} · Parts {row.partsAmount}
            {Number(row.taxAmount) > 0 ? ` · Tax ${row.taxAmount}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Payment",
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={formatEnumLabel(row.status)} showDot />
          {row.correctionNote ? (
            <p className="text-xs text-warning">Correction: {row.correctionNote}</p>
          ) : null}
          {row.reviewNote && !row.correctionNote ? (
            <p className="text-xs text-navy/65">{row.reviewNote}</p>
          ) : null}
          {row.paymentReference ? (
            <p className="text-xs text-success">
              Paid Ref: {row.paymentReference}
              {row.paymentDate ? ` (${row.paymentDate})` : ""}
            </p>
          ) : null}
          {row.paymentRemarks ? (
            <p className="text-xs text-navy/60">{row.paymentRemarks}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "documents",
      header: "Documents & Actions",
      render: (row) => (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {row.documents.map((doc) => (
              <Button
                key={doc.index}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void onDownloadDoc(row.id, doc.index, doc.fileName)}
              >
                {doc.fileName}
              </Button>
            ))}
          </div>
          {row.status === "DRAFT" || row.status === "NEEDS_CORRECTION" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingId(row.id);
                  setForm({
                    repairId: row.repairId,
                    invoiceDate: row.invoiceDate,
                    labourAmount: row.labourAmount,
                    partsAmount: row.partsAmount,
                    otherAuthorizedCosts: row.otherAuthorizedCosts,
                  });
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                loading={busyId === row.id}
                onClick={() => void onSubmitExisting(row.id)}
              >
                Submit
              </Button>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(event) =>
                  setSupportFiles((prev) => ({
                    ...prev,
                    [row.id]: event.target.files?.[0] ?? null,
                  }))
                }
                className="text-xs text-navy/70"
              />
              {supportFiles[row.id] ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={busyId === row.id}
                  onClick={() => void onUploadDoc(row.id)}
                >
                  Attach
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <GarageGuard requiredPermission="garage:invoice:manage" breadcrumbs={[{ label: "Invoices & Payments" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Invoices & Payment Tracking"
          description="Submit invoices for authorized work orders and track review and payment status. Only the insurance company's finance team can approve or mark invoices paid."
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void onSave(true);
          }}
          className={`${panel} grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-3">
            <div>
              <h2 className="text-sm font-semibold text-navy">
                {editingId ? "Edit invoice" : "Prepare garage invoice"}
              </h2>
              {selectedRepair ? (
                <p className="text-xs text-navy/65">
                  Authorized limit: ETB {selectedRepair.authorizedAmount || selectedRepair.estimateAmount || "—"}
                </p>
              ) : null}
            </div>
            <p className="rounded-md bg-page px-3 py-1.5 font-mono text-sm font-bold text-navy">
              Total: ETB {totalAmount.toFixed(2)}
            </p>
          </div>
          {!editingId ? (
            invoiceableRepairs.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3">
                <AlertBanner
                  type="info"
                  title="No work orders are ready for invoicing."
                  message="Only completed repairs (or repairs submitted for completion review) can be invoiced. Finish an active work order first."
                />
              </div>
            ) : (
              <SelectDropdown
                label="Authorized Work Order"
                value={form.repairId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  const match = invoiceableRepairs.find((r) => r.id === nextId);
                  const authAmt = Number(
                    match?.authorizedAmount ?? match?.estimateAmount ?? 0,
                  );
                  setForm((prev) => ({
                    ...prev,
                    repairId: nextId,
                    labourAmount: authAmt > 0 ? authAmt.toFixed(2) : "",
                    partsAmount: authAmt > 0 ? "0.00" : "",
                    otherAuthorizedCosts: "0",
                  }));
                }}
                options={[
                  { value: "", label: "Select work order..." },
                  ...invoiceableRepairs.map((r) => ({
                    value: r.id,
                    label: `${r.workOrderNumber || r.id.slice(0, 8)} — ${r.vehicle} (ETB ${r.authorizedAmount || r.estimateAmount || "—"})`,
                  })),
                ]}
                required
              />
            )
          ) : null}
          {selectedRepair && approvedTotal > 0 && Math.abs(amountDiff) > 0.01 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <AlertBanner
                type={amountDiff > 0 ? "error" : "warning"}
                title={
                  amountDiff > 0
                    ? `Over approved amount by ETB ${amountDiff.toFixed(2)}`
                    : `Lower than approved amount by ETB ${Math.abs(amountDiff).toFixed(2)}`
                }
                message={
                  amountDiff > 0
                    ? "Total exceeds the approved quotation/work order limit. Submit an additional repair authorization request before invoicing more."
                    : "Total differs from the approved quotation amount. Explain any difference in your invoice attachments."
                }
              />
            </div>
          ) : null}
          <TextInput
            label="Invoice date"
            type="date"
            value={form.invoiceDate}
            onChange={(event) => setForm((prev) => ({ ...prev, invoiceDate: event.target.value }))}
            disabled={Boolean(editingId)}
            required
          />
          <TextInput
            label="Labour amount (ETB)"
            value={form.labourAmount}
            onChange={(event) => setForm((prev) => ({ ...prev, labourAmount: event.target.value }))}
            required
          />
          <TextInput
            label="Parts amount (ETB)"
            value={form.partsAmount}
            onChange={(event) => setForm((prev) => ({ ...prev, partsAmount: event.target.value }))}
            required
          />
          <TextInput
            label="Other authorized costs (ETB)"
            value={form.otherAuthorizedCosts}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, otherAuthorizedCosts: event.target.value }))
            }
          />
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
            <Button
              type="submit"
              loading={busyId === "form"}
              disabled={!canSubmitForm || amountDiff > 0.01}
            >
              {editingId ? "Save & resubmit" : "Submit invoice"}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={busyId === "form"}
              disabled={!canSubmitForm || amountDiff > 0.01}
              onClick={() => void onSave(false)}
            >
              Save draft
            </Button>
            {editingId ? (
              <Button type="button" variant="outline" onClick={() => setEditingId(null)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>

        {loading ? (
          <p className={`${panel} p-5 text-sm text-navy/65`}>Loading invoices...</p>
        ) : (
          <DataTable
            data={invoices}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No invoices submitted"
            emptyDescription="Prepare an invoice above for an authorized repair work order."
          />
        )}
      </div>
    </GarageGuard>
  );
}
