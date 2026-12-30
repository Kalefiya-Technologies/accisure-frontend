"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
  getBusinessTimeZone,
} from "@/app/lib/date-utils";
import { fetchAuthorizedDashboard } from "@/app/lib/api-client";
import {
  deriveStaffDashboard,
  staffDashboardFromCompanyApi,
  type StaffDashboardModel,
} from "@/app/lib/dashboard-ops-core";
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
import {
  companyWelcomeTitle,
  signedInDisplayName,
} from "@/app/lib/company-workspace-display";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import { ActivityPanel } from "./_components/ActivityPanel";
import { ClaimReferenceList } from "./_components/ClaimReferenceList";
import { KpiStrip } from "./_components/KpiStrip";
import {
  QuickActions,
  STAFF_CRM_QUICK_ACTIONS,
} from "./_components/QuickActions";
import { RecentAccidentList } from "./_components/RecentAccidentList";
import { OperationsCharts } from "./_components/OperationsCharts";
import { WorkQueuePanel } from "./_components/WorkQueuePanel";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function DashboardPage() {
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state: rawState, isHydrated, apiMode } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const insurerScope = useStaffInsurerScope();
  const rawWorkflow = useWorkflow();
  const workflow = useMemo(
    () => scopeWorkflowForInsurer(rawWorkflow, rawState, insurerScope),
    [rawWorkflow, rawState, insurerScope]
  );
  const businessTimezone = getBusinessTimeZone();
  const today = useTodayDateOnly();

  const [dateRange, setDateRange] = useState<DateRangeValue>(() => ({
    preset: "all",
    from: "",
    to: "",
    timezone: getBusinessTimeZone(),
  }));

  const handleDateRangeApply = useCallback((next: DateRangeValue) => {
    setDateRange({
      ...next,
      timezone: getBusinessTimeZone(),
    });
  }, []);

  const derived = useMemo(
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

  const [remote, setRemote] = useState<StaffDashboardModel | null>(null);

  useEffect(() => {
    if (!apiMode || !currentUser) {
      setRemote(null);
      return;
    }
    let cancelled = false;
    const ranged = Boolean(dateRange.from || dateRange.to);
    fetchAuthorizedDashboard({
      userId: currentUser.id,
      fullName: signedInDisplayName({
        firstName: currentUser.firstName,
        middleName: currentUser.middleName,
        lastName: currentUser.lastName,
        email: currentUser.email,
        companyLegalName: currentUser.companyLegalName,
      }),
      roles: currentUser.roles ?? [],
      permissions: [...effectivePermissions],
      ...(ranged
        ? {
            from: dateRange.from || undefined,
            to: dateRange.to || undefined,
            timezone: businessTimezone,
          }
        : {}),
    })
      .then((payload) => {
        if (!cancelled) {
          setRemote(staffDashboardFromCompanyApi(payload));
        }
      })
      .catch(() => {
        if (!cancelled) setRemote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    apiMode,
    currentUser,
    effectivePermissions,
    dateRange.from,
    dateRange.to,
    businessTimezone,
  ]);

  const dashboard = remote
    ? {
        ...remote,
        claimReferenceItems: derived.claimReferenceItems,
        charts: derived.charts,
      }
    : derived;

  const quickActions = useMemo(
    () =>
      STAFF_CRM_QUICK_ACTIONS.filter((action) =>
        hasPermission(action.requiredPermission)
      ),
    [hasPermission]
  );

  const welcomeTitle = companyWelcomeTitle({
    firstName: currentUser?.firstName,
    lastName: currentUser?.lastName,
    companyLegalName: currentUser?.companyLegalName,
  });

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell wideContent breadcrumbs={[{ label: "Main Dashboard" }]}>
        <div className="space-y-5">
          <PageHeader
            className="gap-3 border-border sm:items-start"
            title={welcomeTitle}
            badge={
              currentUser ? (
                <StatusBadge status={currentUser.status} showDot />
              ) : null
            }
            actions={
              <div className="flex w-full max-w-full flex-col items-stretch gap-1.5 sm:max-w-sm sm:items-end lg:max-w-md">
                <DateRangeFilter
                  value={dateRange}
                  onApply={handleDateRangeApply}
                  align="end"
                />
                <p className="text-left text-xs leading-relaxed text-navy/60 sm:text-right">
                  Timezone{" "}
                  <span className="font-medium text-navy/75">
                    {businessTimezone}
                  </span>
                  . Date range filters activity, money collected, and intake
                  trends. Snapshot KPIs, claim status, and open work use today (
                  <span className="font-mono">{today}</span>).
                </p>
              </div>
            }
          />

          {!isHydrated ? (
            <PageLoader label="Loading operational dashboard..." />
          ) : (
            <>
              <KpiStrip cards={dashboard.kpiCards} />

              <OperationsCharts charts={dashboard.charts} />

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
