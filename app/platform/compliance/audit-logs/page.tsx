"use client";

import { useMemo } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { DataTable, type DataTableColumn, PageHeader } from "@/app/components/ui";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";

interface AuditRow {
  id: string;
  occurredAt: string;
  action: string;
  actorName: string;
  detail: string;
}

export default function ComplianceAuditLogsPage() {
  const { state } = usePlatformOnboarding();

  const rows = useMemo<AuditRow[]>(() => {
    const reviews = state.reviewHistory.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.action,
      actorName: entry.actorName,
      detail: entry.note || entry.applicationId,
    }));
    const invites = state.invitationEvents.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.eventType,
      actorName: entry.actorName,
      detail: entry.note || entry.invitationId,
    }));
    return [...reviews, ...invites].sort((a, b) =>
      b.occurredAt.localeCompare(a.occurredAt)
    );
  }, [state.invitationEvents, state.reviewHistory]);

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: "occurredAt",
      header: "When",
      render: (row) => (
        <span className="text-xs text-navy/70">
          {new Date(row.occurredAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "action",
      header: "Activity",
      render: (row) => <span className="text-sm font-semibold text-navy">{row.action}</span>,
    },
    {
      key: "actorName",
      header: "Actor",
      render: (row) => <span className="text-sm text-navy/80">{row.actorName}</span>,
    },
    {
      key: "detail",
      header: "Detail",
      render: (row) => <span className="text-sm text-navy/70">{row.detail}</span>,
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Audit Logs" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Audit Logs"
            description="Application reviews, activations, suspensions and invitation events. Company claim and policy activity is not included."
          />
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No platform audit events"
            emptyDescription="Application reviews and invitation activity appear here."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
