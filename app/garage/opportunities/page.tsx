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
  askGarageTenderQuestion,
  declineGarageRepairTender,
  formatEnumLabel,
  markGarageTenderViewed,
  submitGarageRepairQuote,
  withdrawGarageRepairQuote,
  type QuoteWithMeta,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import { linkedGarage, openRepairOpportunities } from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  joinRepairTender,
  readGarageSupplier,
  readWorkflow,
  submitRepairQuote,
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

function parseNum(value: string): number {
  const n = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function GarageOpportunitiesPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const rows = openRepairOpportunities(workflow) as RepairWithBackendMeta[];
  const [selectedId, setSelectedId] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [quote, setQuote] = useState({
    repairCost: "",
    laborCost: "",
    paintingCost: "0",
    otherCosts: "0",
    taxAmount: "0",
    spareParts: "",
    estimatedCompletionTime: "",
    validityPeriod: "30 days",
    repairApproach: "",
  });

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];
  const myQuote = selected
    ? (workflow.garageQuotes.find((q) => q.repairId === selected.id) as QuoteWithMeta | undefined)
    : undefined;
  const selectedJoined =
    !isSupplier ||
    selected?.invitationStatus === "JOINED" ||
    selected?.invitationStatus === "ACCEPTED" ||
    selected?.invitationStatus === "QUOTED";
  const selectedDeclined = selected?.invitationStatus === "DECLINED";
  const computedTotal =
    parseNum(quote.repairCost) +
    parseNum(quote.laborCost) +
    parseNum(quote.paintingCost) +
    parseNum(quote.otherCosts) +
    parseNum(quote.taxAmount);

  function hydrateQuoteFromExisting(target: RepairWithBackendMeta) {
    const existing = workflow.garageQuotes.find((q) => q.repairId === target.id) as QuoteWithMeta | undefined;
    if (!existing) return;
    setQuote({
      repairCost: existing.repairCost,
      laborCost: existing.laborCost,
      paintingCost: existing.paintingCost ?? "0",
      otherCosts: existing.otherCosts ?? "0",
      taxAmount: existing.taxAmount ?? "0",
      spareParts: existing.spareParts,
      estimatedCompletionTime: existing.estimatedCompletionTime,
      validityPeriod: existing.validityPeriod ?? "30 days",
      repairApproach: existing.repairApproach,
    });
  }

  async function onSelect(row: RepairWithBackendMeta) {
    setSelectedId(row.id);
    hydrateQuoteFromExisting(row);
    if (isSupplier && row.invitationStatus === "INVITED") {
      try {
        await markGarageTenderViewed(row.id);
        await syncRepairsFromServer();
      } catch {
        // Non-blocking viewed marker
      }
    }
  }

  async function onJoin(repairId: string) {
    setBusyId(repairId);
    const result = await joinRepairTender(repairId);
    setBusyId(null);
    if (!result.ok) {
      showToast({ type: "error", title: "Could not join tender", message: result.error });
      return;
    }
    setSelectedId(repairId);
    showToast({ type: "success", title: "Tender joined", message: "You can now prepare and submit your quotation." });
  }

  async function onDecline(repairId: string) {
    if (!declineReason.trim()) {
      showToast({ type: "error", title: "Reason required", message: "Provide a reason for declining." });
      return;
    }
    setBusyId(repairId);
    try {
      await declineGarageRepairTender(repairId, declineReason.trim());
      setDeclineReason("");
      await syncRepairsFromServer();
      showToast({ type: "success", title: "Invitation declined", message: "Recorded for this tender." });
    } catch (caught) {
      showToast({ type: "error", title: "Could not decline", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onAskQuestion(event: FormEvent) {
    event.preventDefault();
    if (!selected || !questionText.trim()) return;
    setBusyId(selected.id);
    try {
      await askGarageTenderQuestion(selected.id, questionText.trim());
      setQuestionText("");
      await syncRepairsFromServer();
      showToast({ type: "success", title: "Question sent", message: "Private question sent to the insurer." });
    } catch (caught) {
      showToast({ type: "error", title: "Could not send question", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onSaveQuote(mode: "DRAFT" | "SUBMITTED") {
    if (!currentUser || !selected) return;
    if (!isSupplier && !garage) return;
    if (isSupplier && !selectedJoined) {
      showToast({ type: "warning", title: "Join tender first", message: "Accept/join this tender before quoting." });
      return;
    }
    setBusyId(selected.id);
    try {
      if (isSupplier) {
        await submitGarageRepairQuote(selected.id, {
          repairCost: quote.repairCost,
          laborCost: quote.laborCost,
          paintingCost: quote.paintingCost,
          otherCosts: quote.otherCosts,
          taxAmount: quote.taxAmount,
          spareParts: quote.spareParts,
          estimatedCompletionTime: quote.estimatedCompletionTime,
          validityPeriod: quote.validityPeriod,
          repairApproach: quote.repairApproach,
          status: mode,
        });
        await syncRepairsFromServer();
      } else {
        const result = await submitRepairQuote(currentUser.id, {
          repairId: selected.id,
          garageId: garage?.id ?? "",
          repairCost: quote.repairCost,
          laborCost: quote.laborCost,
          spareParts: quote.spareParts,
          estimatedCompletionTime: quote.estimatedCompletionTime,
          repairApproach: quote.repairApproach,
        });
        if (!result.ok) throw new Error(result.error);
      }
      showToast({
        type: "success",
        title: mode === "DRAFT" ? "Draft saved" : "Quotation submitted",
        message: `${selected.tenderReference || selected.id} · ETB ${computedTotal.toFixed(2)}`,
      });
    } catch (caught) {
      showToast({ type: "error", title: "Quote not saved", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onWithdraw(repairId: string) {
    setBusyId(repairId);
    try {
      await withdrawGarageRepairQuote(repairId);
      await syncRepairsFromServer();
      showToast({ type: "success", title: "Quotation withdrawn", message: "Withdrawn before evaluation." });
    } catch (caught) {
      showToast({ type: "error", title: "Could not withdraw", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  const columns: DataTableColumn<RepairWithBackendMeta>[] = [
    {
      key: "id",
      header: "Tender",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => void onSelect(row)}>
          <p className="font-mono text-xs font-bold text-primary">
            {row.tenderReference || row.id.slice(0, 8)}
          </p>
          <p className="text-xs text-navy/55">
            {row.insurerName ? `${row.insurerName} · ` : ""}
            {row.claimReference || row.claimId}
          </p>
        </button>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & Scope",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.vehicle}</p>
          <p className="text-xs text-navy/65">{row.damageSummary}</p>
          {row.repairLocation ? (
            <p className="text-xs text-navy/55">Location: {row.repairLocation}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "deadline",
      header: "Deadline",
      render: (row) => (
        <span className="text-xs text-navy/70">
          {row.submissionDeadline
            ? new Date(row.submissionDeadline).toLocaleString()
            : "Open"}
        </span>
      ),
    },
    {
      key: "invitation",
      header: "Invitation",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            status={formatEnumLabel(row.invitationStatus ?? "INVITED")}
            showDot
          />
          {isSupplier &&
          row.invitationStatus !== "JOINED" &&
          row.invitationStatus !== "ACCEPTED" &&
          row.invitationStatus !== "QUOTED" &&
          row.invitationStatus !== "DECLINED" ? (
            <Button
              type="button"
              size="sm"
              loading={busyId === row.id}
              onClick={() => void onJoin(row.id)}
            >
              Join
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <GarageGuard requiredPermission="quotation:manage" breadcrumbs={[{ label: "Repair Opportunities" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Tender Invitations & Available Tenders"
          description="Eligible repair tenders issued by insurance companies that have approved your garage partnership."
        />

        {isSupplier &&
        (!supplier ||
          supplier.partnerships.every(
            (p) => p.status !== "APPROVED" || p.verificationStatus !== "VERIFIED"
          )) ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            No insurer has approved your garage partnership yet. Apply from Insurance Partnerships to receive eligible tender invitations.
          </p>
        ) : null}

        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No tender invitations"
          emptyDescription="Eligible open tenders from approving insurers appear here."
        />

        {selected && (isSupplier || garage) ? (
          <div className="space-y-4">
            <section className={`${panel} space-y-2 p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-navy">
                    {selected.tenderReference || selected.id} · {selected.vehicle}
                  </h2>
                  <p className="text-xs text-navy/65">
                    {selected.insurerName ? `${selected.insurerName} · ` : ""}
                    Claim {selected.claimReference || selected.claimId}
                    {selected.submissionDeadline
                      ? ` · Deadline: ${new Date(selected.submissionDeadline).toLocaleString()}`
                      : ""}
                  </p>
                </div>
                <StatusBadge
                  status={formatEnumLabel(selected.invitationStatus ?? "INVITED")}
                  showDot
                />
              </div>
              <p className="text-sm text-navy/80">{selected.damageSummary}</p>
              {selected.requiredServiceCategories ? (
                <p className="text-xs text-navy/70">
                  <strong>Required services:</strong> {selected.requiredServiceCategories}
                </p>
              ) : null}
              {selected.repairLocation ? (
                <p className="text-xs text-navy/70">
                  <strong>Repair location:</strong> {selected.repairLocation}
                </p>
              ) : null}
              {selected.inspectionArrangements ? (
                <p className="text-xs text-navy/70">
                  <strong>Inspection:</strong> {selected.inspectionArrangements}
                </p>
              ) : null}
              {selected.tenderTerms ? (
                <p className="text-xs text-navy/70">
                  <strong>Terms:</strong> {selected.tenderTerms}
                </p>
              ) : null}

              {isSupplier && !selectedJoined && !selectedDeclined ? (
                <div className="flex flex-wrap items-end gap-2 border-t border-navy/10 pt-3">
                  <Button
                    type="button"
                    size="sm"
                    loading={busyId === selected.id}
                    onClick={() => void onJoin(selected.id)}
                  >
                    Accept & Join Tender
                  </Button>
                  <div className="min-w-[220px] flex-1">
                    <TextInput
                      label="Decline reason"
                      value={declineReason}
                      onChange={(event) => setDeclineReason(event.target.value)}
                      placeholder="Capacity full, out of service area..."
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={busyId === selected.id}
                    onClick={() => void onDecline(selected.id)}
                  >
                    Decline
                  </Button>
                </div>
              ) : null}
            </section>

            {isSupplier ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h3 className="text-sm font-semibold text-navy">
                  Private Tender Q&A (visible only to you and the insurer)
                </h3>
                {(selected.questions ?? []).length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {(selected.questions ?? []).map((q) => (
                      <li key={q.id} className="rounded-lg border border-navy/10 p-3">
                        <p className="font-semibold text-navy">Q: {q.question}</p>
                        <p className="mt-1 text-navy/75">
                          {q.answer ? `A: ${q.answer}` : "Awaiting insurer response."}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-navy/60">No questions submitted for this tender.</p>
                )}
                <form onSubmit={onAskQuestion} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[260px] flex-1">
                    <TextInput
                      label="Ask a question"
                      value={questionText}
                      onChange={(event) => setQuestionText(event.target.value)}
                      placeholder="Clarify inspection slot, parts preference, or scope..."
                    />
                  </div>
                  <Button type="submit" size="sm" variant="outline" loading={busyId === selected.id}>
                    Send question
                  </Button>
                </form>
              </section>
            ) : null}

            {selectedJoined ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void onSaveQuote("SUBMITTED");
                }}
                className={`${panel} grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-3">
                  <div>
                    <h2 className="text-sm font-semibold text-navy">
                      Prepare / Revise Quotation · {selected.tenderReference || selected.id}
                    </h2>
                    {myQuote ? (
                      <p className="text-xs text-navy/65">
                        Current quote v{myQuote.version ?? 1} · Status: {formatEnumLabel(myQuote.status ?? "SUBMITTED")}
                      </p>
                    ) : null}
                  </div>
                  <p className="rounded-md bg-page px-3 py-1.5 font-mono text-sm font-bold text-navy">
                    Total: ETB {computedTotal.toFixed(2)}
                  </p>
                </div>
                <TextInput
                  label="Spare Parts Cost (ETB)"
                  value={quote.repairCost}
                  onChange={(event) => setQuote((prev) => ({ ...prev, repairCost: event.target.value }))}
                  required
                />
                <TextInput
                  label="Labour Cost (ETB)"
                  value={quote.laborCost}
                  onChange={(event) => setQuote((prev) => ({ ...prev, laborCost: event.target.value }))}
                  required
                />
                <TextInput
                  label="Painting Cost (ETB)"
                  value={quote.paintingCost}
                  onChange={(event) => setQuote((prev) => ({ ...prev, paintingCost: event.target.value }))}
                />
                <TextInput
                  label="Other Justified Costs (ETB)"
                  value={quote.otherCosts}
                  onChange={(event) => setQuote((prev) => ({ ...prev, otherCosts: event.target.value }))}
                />
                <TextInput
                  label="Tax / VAT (ETB)"
                  value={quote.taxAmount}
                  onChange={(event) => setQuote((prev) => ({ ...prev, taxAmount: event.target.value }))}
                />
                <TextInput
                  label="Quotation Validity"
                  value={quote.validityPeriod}
                  onChange={(event) => setQuote((prev) => ({ ...prev, validityPeriod: event.target.value }))}
                  placeholder="30 days"
                />
                <TextInput
                  label="Spare parts breakdown"
                  value={quote.spareParts}
                  onChange={(event) => setQuote((prev) => ({ ...prev, spareParts: event.target.value }))}
                  required
                />
                <TextInput
                  label="Estimated Repair Duration"
                  value={quote.estimatedCompletionTime}
                  onChange={(event) =>
                    setQuote((prev) => ({ ...prev, estimatedCompletionTime: event.target.value }))
                  }
                  placeholder="e.g. 5 working days"
                  required
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <TextArea
                    label="Repair approach"
                    value={quote.repairApproach}
                    onChange={(event) =>
                      setQuote((prev) => ({ ...prev, repairApproach: event.target.value }))
                    }
                    rows={3}
                    required
                  />
                </div>
                <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                  <Button type="submit" loading={busyId === selected.id}>
                    {myQuote ? "Submit revised quotation" : "Submit quotation"}
                  </Button>
                  {isSupplier ? (
                    <Button
                      type="button"
                      variant="outline"
                      loading={busyId === selected.id}
                      onClick={() => void onSaveQuote("DRAFT")}
                    >
                      Save draft
                    </Button>
                  ) : null}
                  {isSupplier && myQuote && myQuote.status !== "WITHDRAWN" ? (
                    <Button
                      type="button"
                      variant="outline"
                      loading={busyId === selected.id}
                      onClick={() => void onWithdraw(selected.id)}
                    >
                      Withdraw quotation
                    </Button>
                  ) : null}
                </div>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </GarageGuard>
  );
}
