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
import { linkedGarage, openRepairOpportunities } from "@/app/lib/garage-portal";
import type { RepairJob } from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  submitRepairQuote,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageOpportunitiesPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);
  const rows = openRepairOpportunities(workflow);
  const [selectedId, setSelectedId] = useState("");
  const [quote, setQuote] = useState({
    repairCost: "",
    spareParts: "",
    laborCost: "",
    estimatedCompletionTime: "",
    repairApproach: "",
  });

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  const columns: DataTableColumn<RepairJob>[] = [
    {
      key: "id",
      header: "Opportunity",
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
          {"competingQuoteCount" in row && typeof row.competingQuoteCount === "number" ? (
            <p className="text-xs text-navy/55">
              {row.competingQuoteCount} other quotation
              {row.competingQuoteCount === 1 ? "" : "s"} received
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "published",
      header: "Published",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {row.tenderPublishedAt
            ? new Date(row.tenderPublishedAt).toLocaleString()
            : "—"}
        </span>
      ),
    },
  ];

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!currentUser || !garage || !selected) return;
    if (garage.status !== "Approved") {
      showToast({
        type: "warning",
        title: "Garage not certified",
        message: "An insurer must approve your garage before you can quote.",
      });
      return;
    }
    const result = await submitRepairQuote(currentUser.id, {
      repairId: selected.id,
      garageId: garage.id,
      ...quote,
    });
    if (!result.ok) {
      showToast({ type: "error", title: "Quote not submitted", message: result.error });
      return;
    }
    setQuote({
      repairCost: "",
      spareParts: "",
      laborCost: "",
      estimatedCompletionTime: "",
      repairApproach: "",
    });
    showToast({
      type: "success",
      title: "Quotation submitted",
      message: selected.id,
    });
  }

  return (
    <GarageGuard breadcrumbs={[{ label: "Repair Opportunities" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Repair Opportunities"
          description="Open tenders published by insurance companies. Submit a quotation from your linked garage profile."
        />

        {!garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Create your garage profile before quoting on opportunities.
          </p>
        ) : null}

        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No open opportunities"
          emptyDescription="Published repair tenders appear here for certified garages."
        />

        {selected && garage ? (
          <form onSubmit={onSubmit} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            <div className="sm:col-span-2">
              <h2 className="text-sm font-semibold text-navy">
                Quote on {selected.id} · {selected.vehicle}
              </h2>
            </div>
            <TextInput
              label="Repair cost"
              value={quote.repairCost}
              onChange={(event) =>
                setQuote((prev) => ({ ...prev, repairCost: event.target.value }))
              }
              required
            />
            <TextInput
              label="Labor cost"
              value={quote.laborCost}
              onChange={(event) =>
                setQuote((prev) => ({ ...prev, laborCost: event.target.value }))
              }
              required
            />
            <TextInput
              label="Spare parts"
              value={quote.spareParts}
              onChange={(event) =>
                setQuote((prev) => ({ ...prev, spareParts: event.target.value }))
              }
              required
            />
            <TextInput
              label="Estimated completion time"
              value={quote.estimatedCompletionTime}
              onChange={(event) =>
                setQuote((prev) => ({
                  ...prev,
                  estimatedCompletionTime: event.target.value,
                }))
              }
              required
            />
            <div className="sm:col-span-2">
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
            <div>
              <Button type="submit">Submit quotation</Button>
            </div>
          </form>
        ) : null}
      </div>
    </GarageGuard>
  );
}
