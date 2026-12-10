"use client";

import { useMemo } from "react";
import { FileText } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  DataTable,
  type DataTableColumn,
  PageHeader,
} from "@/app/components/ui";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";

interface PlatformAuditRow {
  id: string;
  occurredAt: string;
  action: string;
  actorName: string;
  detail: string;
  source: "Application review" | "Invitation";
}

export default function PlatformAuditPage() {
  const { state } = usePlatformOnboarding();

  const rows = useMemo<PlatformAuditRow[]>(() => {
    const reviews = state.reviewHistory.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.action,
      actorName: entry.actorName,
      detail: entry.note || entry.applicationId,
      source: "Application review" as const,
    }));
    const invites = state.invitationEvents.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.eventType,
      actorName: entry.actorName,
      detail: entry.note || entry.invitationId,
      source: "Invitation" as const,
    }));
    return [...reviews, ...invites].sort((a, b) =>
      b.occurredAt.localeCompare(a.occurredAt)
    );
  }, [state.invitationEvents, state.reviewHistory]);

  const columns: DataTableColumn<PlatformAuditRow>[] = [
    {
      key: "occurredAt",
      header: "When",
      sortable: true,
      sortValue: (row) => row.occurredAt,
      render: (row) => (
        <span className="text-xs text-navy/70">
          {new Date(row.occurredAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "action",
      header: "Decision",
      render: (row) => <span className="text-sm font-semibold text-navy">{row.action}</span>,
    },
    {
      key: "actorName",
      header: "Actor",
      render: (row) => <span className="text-sm text-navy/80">{row.actorName}</span>,
    },
    {
      key: "source",
      header: "Source",
      render: (row) => <span className="text-xs text-navy/60">{row.source}</span>,
    },
    {
      key: "detail",
      header: "Detail",
      render: (row) => <span className="text-sm text-navy/70">{row.detail}</span>,
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Audit Logs" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Audit Logs"
            description="Record who managed an insurance company and which platform decision was made. This log does not include company claim or policy activity."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <FileText className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Governance
              </span>
            }
          />

          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No platform audit events"
            emptyDescription="Application reviews and invitation lifecycle events appear here."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
