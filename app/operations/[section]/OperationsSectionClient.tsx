"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import type {
  OperationRecord,
  OperationsSectionPayload,
} from "@/app/api/operations/route";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  StatusBadge,
} from "@/app/components/ui";
import type { Permission } from "@/app/lib/auth-types";
import { buildLiveOperationRecords } from "@/app/lib/operational-reports-core";
import {
  investigationStatusCounts,
  premiumRuleCounts,
  scopeWorkflowForInsurer,
  settlementPaymentCounts,
} from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
  syncAssessmentsFromServer,
  syncGaragesFromServer,
  syncInvestigationsFromServer,
  syncPremiumRulesFromServer,
  syncRecoveriesFromServer,
  syncSettlementsFromServer,
} from "@/app/lib/staff-workflow-store";
import {
  useScopedOpsState,
  useStaffInsurerScope,
} from "@/app/lib/use-staff-insurer";
import { ReportsModule } from "@/app/operations/_components/ReportsModule";
import { panel } from "@/app/components/ui/styles";

const SECTION_PERMISSION: Record<string, Permission> = {
  customers: "customer:view",
  policies: "policy:view",
  accidents: "accident:view",
  assessments: "assessment:view",
  investigations: "investigation:view",
  garages: "garage:view",
  finance: "payment:view",
  communication: "notification:view",
  reports: "report:view",
  "premium-rules": "premium-rule:view",
  settlements: "settlement:view",
  recovery: "recovery:view",
  audit: "audit:view",
  analytics: "analytics:view",
};

const CREATE_ACTIONS: Partial<
  Record<string, { label: string; permission: Permission; href: string }>
> = {
  garages: {
    label: "Register garage",
    permission: "garage:view",
    href: "/operations/garages/new",
  },
  recovery: {
    label: "Open recovery case",
    permission: "recovery:manage",
    href: "/operations/recovery/new",
  },
  settlements: {
    label: "Prepare settlement",
    permission: "settlement:create",
    href: "/operations/settlements/new",
  },
  finance: {
    label: "Prepare settlement",
    permission: "settlement:create",
    href: "/operations/settlements/new",
  },
  "premium-rules": {
    label: "Add premium rule",
    permission: "premium-rule:manage",
    href: "/operations/premium-rules/new",
  },
  assessments: {
    label: "Record AI assessment",
    permission: "assessment:review",
    href: "/operations/assessments/new",
  },
  investigations: {
    label: "Flag claim for review",
    permission: "claim:assign",
    href: "/operations/investigations/new",
  },
};

export function OperationsSectionClient({ section }: { section: string }) {
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission, isHydrated } =
    useAuth();
  const insurerScope = useStaffInsurerScope();
  const { state: rawOpsState, isHydrated: opsHydrated, apiMode } = useInsuranceOps();
  const opsState = useScopedOpsState(rawOpsState);
  const { notifications } = useNotifications();
  const rawWorkflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const workflow = useMemo(
    () => scopeWorkflowForInsurer(rawWorkflow, rawOpsState, insurerScope),
    [rawWorkflow, rawOpsState, insurerScope]
  );

  const [data, setData] = useState<OperationsSectionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!isHydrated || !currentUser) return;
    const controller = new AbortController();

    fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section,
        permissions: effectivePermissions,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 403) {
          router.replace("/403");
          return null;
        }
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        return (await res.json()) as OperationsSectionPayload;
      })
      .then((payload) => {
        if (payload) setData(payload);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load operational module data.");
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [section, currentUser, effectivePermissions, isHydrated, refreshTick, router]);

  useEffect(() => {
    if (!apiMode) return;
    if (section === "premium-rules") {
      void syncPremiumRulesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "settlements" || section === "finance") {
      void syncSettlementsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "recovery") {
      void syncRecoveriesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "assessments") {
      void syncAssessmentsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "garages") {
      void syncGaragesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "investigations") {
      void syncInvestigationsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
  }, [apiMode, section, refreshTick]);

  const liveRecords = useMemo(
    () =>
      buildLiveOperationRecords(section, opsState, workflow, notifications),
    [section, opsState, workflow, notifications]
  );

  const records = liveRecords.length ? liveRecords : data?.records ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.primary.toLowerCase().includes(q) ||
        r.secondary.toLowerCase().includes(q) ||
        r.ownerOrActor.toLowerCase().includes(q)
    );
  }, [records, query]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const createAction = CREATE_ACTIONS[section];
  const canCreate =
    createAction &&
    hasPermission(createAction.permission) &&
    !(
      section === "investigations" &&
      (currentUser?.roles ?? []).includes("Claims Fraud Investigator")
    );
  const investigationCounts =
    section === "investigations" ? investigationStatusCounts(workflow) : null;
  const investigationCards = investigationCounts
    ? [
        { label: "Flagged Claims", value: investigationCounts.flagged },
        {
          label: "Assigned Investigations",
          value: investigationCounts.assigned,
        },
        {
          label: "Under Investigation",
          value: investigationCounts.underInvestigation,
        },
        {
          label: "Awaiting Evidence",
          value: investigationCounts.awaitingEvidence,
        },
        {
          label: "Reports Submitted",
          value: investigationCounts.reportsSubmitted,
        },
        { label: "Closed Cases", value: investigationCounts.closed },
      ]
    : [];
  const financeCounts =
    section === "finance" ? settlementPaymentCounts(workflow) : null;
  const financeCards = financeCounts
    ? [
        {
          label: "Pending Settlements",
          value: financeCounts.pendingSettlements,
        },
        {
          label: "Payments Processing",
          value: financeCounts.paymentsProcessing,
        },
        {
          label: "Completed Payments",
          value: financeCounts.completedPayments,
        },
        { label: "Failed Payments", value: financeCounts.failedPayments },
        {
          label: "Awaiting Approval",
          value: financeCounts.awaitingApproval,
        },
        {
          label: "Total Paid",
          value: financeCounts.totalPaid,
          format: "currency" as const,
        },
      ]
    : [];
  const premiumCounts =
    section === "premium-rules" ? premiumRuleCounts(workflow) : null;
  const premiumCards = premiumCounts
    ? [
        { label: "Active Rules", value: premiumCounts.activeRules },
        { label: "Draft Rules", value: premiumCounts.draftRules },
        {
          label: "Pending Approval",
          value: premiumCounts.pendingApproval,
        },
      ]
    : [];
  const summaryCards = investigationCards.length
    ? investigationCards
    : financeCards.length
      ? financeCards
      : premiumCards;

  const columns: DataTableColumn<OperationRecord>[] = [
    {
      key: "id",
      header: data?.columns.idLabel ?? "ID",
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => (
        <span className="font-mono text-xs font-bold text-primary">{r.id}</span>
      ),
    },
    {
      key: "primary",
      header: data?.columns.primaryLabel ?? "Item",
      sortable: true,
      sortValue: (r) => r.primary,
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.primary}</p>
          <p className="text-xs text-navy/60">{r.secondary}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: data?.columns.actorLabel ?? "Assigned",
      render: (r) => (
        <span className="text-xs text-navy/80">{r.ownerOrActor}</span>
      ),
    },
    {
      key: "date",
      header: data?.columns.dateLabel ?? "Date",
      sortable: true,
      sortValue: (r) => r.date,
      render: (r) => (
        <span className="font-mono text-xs text-navy/75">{r.date}</span>
      ),
    },
    {
      key: "metric",
      header: data?.columns.metricLabel ?? "Value",
      align: "right",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-navy">{r.metric}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <RoleGuard
      requiredPermission={SECTION_PERMISSION[section] ?? "dashboard:view"}
    >
      <AppShell breadcrumbs={[{ label: data?.breadcrumb ?? section }]}>
        {(loading && !data) || !opsHydrated ? (
          <PageLoader label="Loading operational module..." />
        ) : error ? (
          <AlertBanner type="error" message={error} />
        ) : data ? (
          <div className="space-y-5">
            <PageHeader
              title={data.title}
              description={data.description}
              actions={
                <div className="flex flex-wrap gap-2">
                  {canCreate ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => router.push(createAction.href)}
                    >
                      {createAction.label}
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      setRefreshTick((t) => t + 1);
                    }}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Refresh
                  </Button>
                </div>
              }
            />

            {section === "audit" ? (
              <AlertBanner
                type="info"
                title="Immutable audit history"
                message="Audit records cannot be edited or deleted. Integrity is the chronological activity log written with each operational change."
              />
            ) : null}
            {section === "investigations" ? (
              <AlertBanner
                type="info"
                title="Flagged is not fraud"
                message="A flagged claim is queued for investigation assignment by an Insurance Claims Officer or Claims Manager. AI risk indicators support investigation and do not declare fraud. Final claim decisions stay with authorized officers."
              />
            ) : null}
            {section === "finance" ? (
              <AlertBanner
                type="info"
                title="Approved amounts are locked"
                message="Payment Administrators prepare and process payouts. They cannot change an already approved settlement amount. Failed or uncertain payments must be retried safely without creating duplicates."
              />
            ) : null}
            {section === "premium-rules" ? (
              <AlertBanner
                type="info"
                title="Approval required before activation"
                message="Underwriters create and submit premium rules. An authorized Insurance Manager or Officer activates them. Issued policies keep the premium calculation recorded at issue and are not silently recalculated when rules change."
              />
            ) : null}

            {summaryCards.length ? (
              <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                {summaryCards.map((card) => (
                  <div key={card.label} className={`${panel} p-4`}>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                      {card.label}
                    </p>
                    <p className="mt-2 font-display text-3xl text-navy">
                      {"format" in card && card.format === "currency"
                        ? card.value.toLocaleString()
                        : card.value}
                    </p>
                  </div>
                ))}
              </section>
            ) : null}

            {section === "reports" || section === "analytics" ? (
              <ReportsModule workflow={workflow} />
            ) : (
              <>
                <div className="rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs">
                  <SearchInput
                    value={query}
                    onChange={(v) => {
                      setQuery(v);
                      setPage(1);
                    }}
                    placeholder="Filter operational records..."
                    className="max-w-md"
                  />
                </div>

                <DataTable
                  data={paged}
                  columns={columns}
                  keyExtractor={(r) => r.id}
                  onRowClick={(row) => {
                    if (row.href) router.push(row.href);
                  }}
                  emptyTitle="No records yet"
                  emptyDescription="Create a record in this module. Empty lists are expected until staff add data."
                />

                <Pagination
                  currentPage={page}
                  totalItems={filtered.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        ) : null}
      </AppShell>
    </RoleGuard>
  );
}
