"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  DateRangeFilter,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  DateRangeValue,
  computePresetDateRange,
  formatIsoDateInTimeZone,
  getBusinessTimeZone,
} from "@/app/lib/date-utils";
import { deriveStaffDashboard } from "@/app/lib/dashboard-ops-core";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { scopeWorkflowForInsurer } from "@/app/lib/staff-workflow-core";
import {
  useScopedOpsState,
  useStaffInsurerScope,
} from "@/app/lib/use-staff-insurer";
import { ActivityPanel } from "./_components/ActivityPanel";
import { ClaimReferenceList } from "./_components/ClaimReferenceList";
import { KpiStrip } from "./_components/KpiStrip";
import {
  QuickActions,
  STAFF_CRM_QUICK_ACTIONS,
} from "./_components/QuickActions";
import { RecentAccidentList } from "./_components/RecentAccidentList";
import { WorkQueuePanel } from "./_components/WorkQueuePanel";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function DashboardPage() {
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state: rawState, isHydrated } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const insurerScope = useStaffInsurerScope();
  const rawWorkflow = useWorkflow();
  const workflow = useMemo(
    () => scopeWorkflowForInsurer(rawWorkflow, rawState, insurerScope),
    [rawWorkflow, rawState, insurerScope]
  );
  const businessTimezone = getBusinessTimeZone();
  const today = formatIsoDateInTimeZone(new Date(), businessTimezone);

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    computePresetDateRange("all", getBusinessTimeZone())
  );

  const handleDateRangeApply = useCallback((next: DateRangeValue) => {
    setDateRange({
      ...next,
      timezone: getBusinessTimeZone(),
    });
  }, []);

  const dashboard = useMemo(
    () =>
      deriveStaffDashboard(state, {
        today,
        activityFrom: dateRange.from || undefined,
        activityTo: dateRange.to || undefined,
        assignedOfficerAccountId: currentUser?.id,
        workflow,
        permissions: effectivePermissions,
        roles: currentUser?.roles,
      }),
    [
      state,
      today,
      dateRange.from,
      dateRange.to,
      currentUser?.id,
      currentUser?.roles,
      workflow,
      effectivePermissions,
    ]
  );

  const quickActions = useMemo(
    () =>
      STAFF_CRM_QUICK_ACTIONS.filter((action) =>
        hasPermission(action.requiredPermission)
      ),
    [hasPermission]
  );

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell breadcrumbs={[{ label: "Main Dashboard" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Welcome back"
            description={
              currentUser?.roles.join(" · ") ?? "Company workspace"
            }
            badge={
              currentUser ? (
                <StatusBadge status={currentUser.status} showDot />
              ) : null
            }
          />

          <section className="rounded-lg border border-border bg-card p-4">
            <DateRangeFilter
              value={dateRange}
              onApply={handleDateRangeApply}
            />
            <p className="mt-2 text-xs text-navy/60">
              Company operational timezone is {businessTimezone}. Date range
              filters activity only. Snapshot KPIs use today (
              <span className="font-mono">{today}</span>).
            </p>
          </section>

          {!isHydrated ? (
            <PageLoader label="Loading operational dashboard..." />
          ) : (
            <>
              <KpiStrip cards={dashboard.kpiCards} />

              <div className="grid gap-6 lg:grid-cols-2">
                <WorkQueuePanel items={dashboard.workQueues} />
                <ActivityPanel items={dashboard.activity} />
              </div>

              <RecentAccidentList items={dashboard.recentAccidents} />

              <ClaimReferenceList items={dashboard.claimReferenceItems} />

              <QuickActions actions={quickActions} />
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
