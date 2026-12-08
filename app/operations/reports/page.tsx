"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import type { OperationsSectionPayload } from "@/app/api/operations/route";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  Button,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import {
  DEFAULT_ADMIN_GOVERNANCE_STATE,
  readAdminGovernance,
  subscribeAdminGovernance,
} from "@/app/lib/admin-governance";
import {
  derivePremiumStatus,
  isActiveOwnership,
  isPolicyEffective,
} from "@/app/lib/insurance-ops-core";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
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

const DEPARTMENT_OPTIONS = [
  { value: "All", label: "All Departments" },
  { value: "Customer Operations", label: "Customer Operations" },
  { value: "Vehicle Registry", label: "Vehicle Registry" },
  { value: "Insurance Operations", label: "Insurance Operations" },
  { value: "Finance & Billing", label: "Finance & Billing" },
  { value: "Claims & Incidents", label: "Claims & Incidents" },
  { value: "Administration", label: "Administration" },
  { value: "Communication", label: "Communication" },
];

export default function OperationalReportsPage() {
  const { accounts, effectivePermissions } = useAuth();
  const { state: opsState } = useInsuranceOps();
  const { notifications, unreadCount } = useNotifications();
  const today = useTodayDateOnly();
  const workflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const governance = useSyncExternalStore(
    subscribeAdminGovernance,
    readAdminGovernance,
    () => DEFAULT_ADMIN_GOVERNANCE_STATE
  );

  const [backendRecords, setBackendRecords] = useState<
    OperationsSectionPayload["records"]
  >([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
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
        // Keep local cross-department report fallback on network error
      });
    return () => controller.abort();
  }, [effectivePermissions, refreshTick]);

  const localDepartmentReports = useMemo<DepartmentReportRow[]>(() => {
    const verifiedCustomers = opsState.customers.filter(
      (c) => c.verificationStatus === "Verified"
    ).length;
    const pendingCustomers = opsState.customers.filter(
      (c) => c.verificationStatus === "Pending review"
    ).length;
    const activeVehicles = opsState.vehicles.filter((v) =>
      isActiveOwnership(v, today)
    ).length;
    const effectivePolicies = opsState.policies.filter((p) =>
      isPolicyEffective(p, today)
    ).length;

    let premiumsDue = 0;
    let premiumsOverdue = 0;
    let premiumsPaid = 0;
    for (const p of opsState.premiums) {
      const status = derivePremiumStatus(p, opsState.paymentTransactions, today);
      if (status === "Due") premiumsDue += 1;
      else if (status === "Overdue") premiumsOverdue += 1;
      else if (status === "Paid") premiumsPaid += 1;
    }

    const activeAccounts = accounts.filter((a) => a.status === "Active").length;
    const suspendedAccounts = accounts.filter(
      (a) => a.status === "Suspended"
    ).length;

    return [
      {
        id: "RPT-CUST-01",
        department: "Customer Operations",
        reportName: "Policyholder Verification & Onboarding Summary",
        details: `${verifiedCustomers} verified · ${pendingCustomers} pending review`,
        scope: "Customer Operations",
        generated: today,
        summary: `${opsState.customers.length} total`,
        status: pendingCustomers > 0 ? "Action Needed" : "Healthy",
      },
      {
        id: "RPT-VEH-01",
        department: "Vehicle Registry",
        reportName: "Active Vehicle Ownerships & Verification Report",
        details: `${activeVehicles} active ownerships across ${opsState.vehicles.length} records`,
        scope: "Vehicle Registry",
        generated: today,
        summary: `${activeVehicles} active`,
        status: "Healthy",
      },
      {
        id: "RPT-POL-01",
        department: "Insurance Operations",
        reportName: "Policy Portfolio & Effective Coverage Report",
        details: `${effectivePolicies} effective policies out of ${opsState.policies.length} total`,
        scope: "Insurance Operations",
        generated: today,
        summary: `${effectivePolicies} effective`,
        status: effectivePolicies > 0 ? "Active" : "Pending",
      },
      {
        id: "RPT-FIN-01",
        department: "Finance & Billing",
        reportName: "Premium Billing, Collections & Payment Report",
        details: `${premiumsPaid} paid · ${premiumsDue} due · ${premiumsOverdue} overdue`,
        scope: "Finance & Billing",
        generated: today,
        summary: `${opsState.paymentTransactions.length} txns`,
        status: premiumsOverdue > 0 ? "Attention" : "On Track",
      },
      {
        id: "RPT-CLM-01",
        department: "Claims & Incidents",
        reportName: "Claim References & Incident Intake Report",
        details: `${opsState.claims.length} claims · ${opsState.accidents.length} accidents`,
        scope: "Claims & Incidents",
        generated: today,
        summary: `${opsState.claims.length} open`,
        status: "Active",
      },
      {
        id: "RPT-ADM-01",
        department: "Administration",
        reportName: "User Access, Roles & Security Audit Report",
        details: `${activeAccounts} active · ${suspendedAccounts} deactivated · ${governance.auditRecords.length} audit logs`,
        scope: "Administration",
        generated: today,
        summary: `${accounts.length} accounts`,
        status: "Healthy",
      },
      {
        id: "RPT-COM-01",
        department: "Communication",
        reportName: "Notification Delivery & Unread Alert Report",
        details: `${notifications.length} total alerts · ${unreadCount} unread`,
        scope: "Communication",
        generated: today,
        summary: `${unreadCount} unread`,
        status: unreadCount > 0 ? "Pending" : "Clear",
      },
    ];
  }, [opsState, accounts, governance.auditRecords.length, notifications.length, unreadCount, today]);

  const combinedRows = useMemo<DepartmentReportRow[]>(() => {
    const mappedBackend: DepartmentReportRow[] = backendRecords.map((r) => ({
      id: r.id,
      department: r.ownerOrActor || "Backend",
      reportName: r.primary,
      details: r.secondary,
      scope: r.ownerOrActor,
      generated: r.date,
      summary: r.metric,
      status: r.status,
    }));
    return [...mappedBackend, ...localDepartmentReports];
  }, [backendRecords, localDepartmentReports]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedRows.filter((row) => {
      const matchesDept =
        departmentFilter === "All" || row.department === departmentFilter;
      const matchesQuery =
        !q ||
        row.id.toLowerCase().includes(q) ||
        row.reportName.toLowerCase().includes(q) ||
        row.details.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });
  }, [combinedRows, query, departmentFilter]);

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
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} showIcon={false} />,
    },
  ];

  return (
    <RoleGuard requiredPermission="report:view">
      <AppShell breadcrumbs={[{ label: "Reporting" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Operational Reporting"
            description="Cross-departmental operational reports covering customer onboarding, vehicles, policies, billing, claims, administration, and communications."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <BarChart3 className="h-3.5 w-3.5" />
                {combinedRows.length} department reports
              </span>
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

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Filter Operational Reports
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search report ID, department, or metric..."
              />
            </div>
            <div className="md:col-span-4">
              <SelectDropdown
                label="Department"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setPage(1);
                }}
                options={DEPARTMENT_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(r) => r.id}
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
