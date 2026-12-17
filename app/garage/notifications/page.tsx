"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  DataTable,
  type DataTableColumn,
  PageHeader,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  garageRepairsByStatus,
  garageSubmittedQuotes,
  linkedGarage,
  openRepairOpportunities,
} from "@/app/lib/garage-portal";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

type GarageNotice = {
  id: string;
  title: string;
  detail: string;
  at: string;
};

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageNotificationsPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);

  const notices = useMemo(() => {
    const items: GarageNotice[] = [];
    const opportunities = openRepairOpportunities(workflow);
    for (const repair of opportunities.slice(0, 8)) {
      items.push({
        id: `opp-${repair.id}`,
        title: "New repair opportunity",
        detail: `${repair.id} · ${repair.vehicle}`,
        at: repair.tenderPublishedAt || repair.updatedAt || repair.createdAt,
      });
    }
    if (garage) {
      for (const quote of garageSubmittedQuotes(workflow, garage.id).slice(0, 8)) {
        items.push({
          id: `quote-${quote.id}`,
          title: "Quotation on file",
          detail: `${quote.id} for ${quote.repairId}`,
          at: quote.submittedAt,
        });
      }
      for (const repair of garageRepairsByStatus(workflow, garage.id, "Awarded")) {
        items.push({
          id: `award-${repair.id}`,
          title: "Repair awarded to your garage",
          detail: `${repair.id} · ${repair.vehicle}`,
          at: repair.awardedAt || repair.updatedAt || repair.createdAt,
        });
      }
      for (const repair of garageRepairsByStatus(workflow, garage.id, "In Progress")) {
        items.push({
          id: `active-${repair.id}`,
          title: "Active repair in progress",
          detail: `${repair.id} · ${repair.vehicle}`,
          at: repair.updatedAt || repair.createdAt,
        });
      }
    }
    return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [workflow, garage]);

  const columns: DataTableColumn<GarageNotice>[] = [
    {
      key: "title",
      header: "Notification",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.title}</p>
          <p className="text-xs text-navy/65">{row.detail}</p>
        </div>
      ),
    },
    {
      key: "at",
      header: "When",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {row.at ? new Date(row.at).toLocaleString() : "—"}
        </span>
      ),
    },
  ];

  return (
    <GarageGuard breadcrumbs={[{ label: "Notifications" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Notifications"
          description="Garage-relevant updates: open opportunities, quotation activity, and awarded work."
        />

        {!garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Create your garage profile to receive workshop notifications.
          </p>
        ) : null}

        <DataTable
          data={notices}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No notifications"
          emptyDescription="Opportunity and award activity for your garage will show here."
        />
      </div>
    </GarageGuard>
  );
}
