"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertBanner,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  formatEnumLabel,
  listGarageNotifications,
  markAllGarageNotificationsRead,
  markGarageNotificationRead,
  type NestGarageNotification,
} from "@/app/lib/garages-api";
import {
  garageRepairsByStatusForIds,
  garageSubmittedQuotesForIds,
  linkedGarage,
  openRepairOpportunities,
} from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

type NoticeRow = {
  id: string;
  title: string;
  detail: string;
  type: string;
  readAt: string | null;
  at: string;
};

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageNotificationsPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const [serverRows, setServerRows] = useState<NestGarageNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh() {
    if (!isSupplier) return;
    setError(null);
    try {
      setServerRows(await listGarageNotifications());
    } catch (caught) {
      setError(nestErrorMessage(caught));
    }
  }

  useEffect(() => {
    if (!isSupplier) return;
    let active = true;
    void listGarageNotifications()
      .then((rows) => {
        if (active) setServerRows(rows);
      })
      .catch((caught) => {
        if (active) setError(nestErrorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, [isSupplier]);

  const legacyNotices = useMemo<NoticeRow[]>(() => {
    if (isSupplier) return [];
    const items: NoticeRow[] = [];
    for (const repair of openRepairOpportunities(workflow).slice(0, 8)) {
      items.push({
        id: `opp-${repair.id}`,
        title: "New repair tender invitation",
        detail: `${repair.id} · ${repair.vehicle}`,
        type: "TENDER",
        readAt: null,
        at: repair.tenderPublishedAt || repair.updatedAt || repair.createdAt,
      });
    }
    if (garage) {
      for (const quote of garageSubmittedQuotesForIds(workflow, [garage.id]).slice(0, 8)) {
        items.push({
          id: `quote-${quote.id}`,
          title: "Quotation on file",
          detail: `${quote.id} for ${quote.repairId}`,
          type: "QUOTE",
          readAt: null,
          at: quote.submittedAt,
        });
      }
      for (const repair of garageRepairsByStatusForIds(workflow, [garage.id], "Awarded")) {
        items.push({
          id: `award-${repair.id}`,
          title: "Repair awarded",
          detail: `${repair.id} · ${repair.vehicle}`,
          type: "AWARD",
          readAt: null,
          at: repair.awardedAt || repair.updatedAt || repair.createdAt,
        });
      }
    }
    return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [isSupplier, workflow, garage]);

  const rows: NoticeRow[] = isSupplier
    ? serverRows.map((n) => ({
        id: n.id,
        title: n.title,
        detail: n.message,
        type: n.eventType,
        readAt: n.readAt,
        at: n.createdAt,
      }))
    : legacyNotices;

  async function onMarkRead(id: string) {
    setBusyId(id);
    try {
      await markGarageNotificationRead(id);
      await refresh();
    } catch (caught) {
      showToast({ type: "error", title: "Could not mark read", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  async function onMarkAllRead() {
    setBusyId("all");
    try {
      await markAllGarageNotificationsRead();
      await refresh();
    } catch (caught) {
      showToast({ type: "error", title: "Could not mark all read", message: nestErrorMessage(caught) });
    } finally {
      setBusyId(null);
    }
  }

  const columns: DataTableColumn<NoticeRow>[] = [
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
      key: "type",
      header: "Event",
      render: (row) => <span className="text-xs text-navy/65">{formatEnumLabel(row.type)}</span>,
    },
    {
      key: "state",
      header: "State",
      render: (row) => (
        <StatusBadge status={row.readAt ? "Read" : "Unread"} showDot />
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
    {
      key: "action",
      header: "",
      render: (row) =>
        isSupplier && !row.readAt ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={busyId === row.id}
            onClick={() => void onMarkRead(row.id)}
          >
            Mark read
          </Button>
        ) : null,
    },
  ];

  return (
    <GarageGuard requiredPermission="garage:view" breadcrumbs={[{ label: "Notifications" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Notifications"
          description="Persisted updates on registration, document verification, partnerships, tenders, awards, work orders, invoices, and payments."
          actions={
            isSupplier && serverRows.some((n) => !n.readAt) ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyId === "all"}
                onClick={() => void onMarkAllRead()}
              >
                Mark all read
              </Button>
            ) : undefined
          }
        />

        {error ? <AlertBanner type="error" message={error} /> : null}
        {!isSupplier && !garage ? (
          <p className={`${panel} p-5 text-sm text-navy/70`}>
            Create your garage profile to receive workshop notifications.
          </p>
        ) : null}

        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No notifications"
          emptyDescription="Supplier events from AcciSure and partner insurers will appear here."
        />
      </div>
    </GarageGuard>
  );
}
