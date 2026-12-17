"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import type { OperationsSectionPayload } from "@/app/api/operations/route";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  Button,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { seesOnlyReferredClaims } from "@/app/lib/insurance-ops-core";
import { ReportsModule } from "@/app/operations/_components/ReportsModule";

interface DepartmentReportRow {
  id: string;
  department: string;
  reportName: string;
  details: string;
  scope: string;
  generated: string;
  summary: string;
  status: string;
}

export default function OperationalReportsPage() {
  const { effectivePermissions } = useAuth();
  const investigationReports = seesOnlyReferredClaims(effectivePermissions);
  const workflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );

  const [backendRecords, setBackendRecords] = useState<
    OperationsSectionPayload["records"]
  >([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section: "reports",
        permissions: effectivePermissions,
      }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: OperationsSectionPayload | null) => {
        if (payload?.records) setBackendRecords(payload.records);
      })
      .catch(() => {
        // Live export below still works without the catalog request.
      });
    return () => controller.abort();
  }, [effectivePermissions, refreshTick]);

  const rows = useMemo<DepartmentReportRow[]>(
    () =>
      backendRecords.map((r) => ({
        id: r.id,
        department: r.ownerOrActor || "Operations",
        reportName: r.primary,
        details: r.secondary,
        scope: r.ownerOrActor,
        generated: r.date,
        summary: r.metric,
        status: r.status,
      })),
    [backendRecords]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.id.toLowerCase().includes(q) ||
        row.reportName.toLowerCase().includes(q) ||
        row.details.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q)
    );
  }, [rows, query]);

  const pageSize = 8;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<DepartmentReportRow>[] = [
    {
      key: "id",
      header: "Report ID",
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => (
        <span className="font-mono text-xs font-bold text-primary">{r.id}</span>
      ),
    },
    {
      key: "reportName",
      header: "Report Name",
      sortable: true,
      sortValue: (r) => r.reportName,
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.reportName}</p>
          <p className="text-xs text-navy/65">{r.details}</p>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Department",
      sortable: true,
      sortValue: (r) => r.scope,
      render: (r) => (
        <span className="rounded-md bg-page px-2 py-0.5 text-xs font-semibold text-navy/80">
          {r.scope}
        </span>
      ),
    },
    {
      key: "generated",
      header: "Generated",
      sortable: true,
      sortValue: (r) => r.generated,
      render: (r) => (
        <span className="font-mono text-xs text-navy/75">{r.generated}</span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      align: "right",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-navy">
          {r.summary}
        </span>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="report:view">
      <AppShell
        breadcrumbs={[
          { label: investigationReports ? "Investigation Reports" : "Reporting" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title={investigationReports ? "Investigation Reports" : "Operational Reporting"}
            description={
              investigationReports
                ? "Review flagged claims, investigation outcomes, and referral history for cases assigned to the fraud desk."
                : "Export accidents, claims, financial, and repair records created by staff. Catalog rows appear only when a backend report exists."
            }
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRefreshTick((t) => t + 1)}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Refresh
              </Button>
            }
          />

          <div className="rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs">
            <SearchInput
              value={query}
              onChange={(v) => {
                setQuery(v);
                setPage(1);
              }}
              placeholder="Search saved reports..."
            />
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(r) => r.id}
            emptyTitle="No saved reports"
            emptyDescription="Department catalog rows are not preloaded. Export below uses live operational records."
          />

          {filtered.length > pageSize && (
            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          )}

          <ReportsModule workflow={workflow} />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
