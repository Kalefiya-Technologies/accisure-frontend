"use client";

import { useCallback, useMemo, useState } from "react";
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
  getLocalTimeZone,
} from "@/app/lib/date-utils";
import { deriveStaffDashboard } from "@/app/lib/dashboard-ops-core";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import { ActivityPanel } from "./_components/ActivityPanel";
import { ClaimReferenceList } from "./_components/ClaimReferenceList";
import { KpiStrip } from "./_components/KpiStrip";
import {
  QuickActions,
  STAFF_CRM_QUICK_ACTIONS,
} from "./_components/QuickActions";
import { WorkQueuePanel } from "./_components/WorkQueuePanel";

export default function DashboardPage() {
  const { currentUser, hasPermission } = useAuth();
  const { state, isHydrated } = useInsuranceOps();
  const today = useTodayDateOnly();

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    computePresetDateRange("all", getLocalTimeZone())
  );

  const handleDateRangeApply = useCallback((next: DateRangeValue) => {
    setDateRange(next);
  }, []);

  const dashboard = useMemo(
    () =>
      deriveStaffDashboard(state, {
        today,
        activityFrom: dateRange.from || undefined,
        activityTo: dateRange.to || undefined,
      }),
    [state, today, dateRange.from, dateRange.to]
  );

  const quickActions = useMemo(
    () =>
      STAFF_CRM_QUICK_ACTIONS.filter((action) =>
        hasPermission(action.requiredPermission)
      ),
    [hasPermission]
  );
  const kpiCards = useMemo(
    () =>
      dashboard.kpiCards.filter((card) => {
        if (
          card.id === "customers" ||
          card.id === "pending-verification" ||
          card.id === "more-info-requested"
        ) {
          return hasPermission("customer:view");
        }
        if (card.id === "active-ownerships") return hasPermission("vehicle:view");
        if (card.id === "effective-policies") return hasPermission("policy:view");
        if (card.id === "premiums-due" || card.id === "premiums-overdue") {
          return hasPermission("premium:view");
        }
        if (card.id === "open-claim-refs") return hasPermission("claim:view");
        return false;
      }),
    [dashboard.kpiCards, hasPermission]
  );
  const workQueues = useMemo(
    () =>
      dashboard.workQueues.filter((item) =>
        item.kind === "customer-verification"
          ? hasPermission("customer:view")
          : hasPermission("premium:view")
      ),
    [dashboard.workQueues, hasPermission]
  );
  const showInsuranceActivity =
    hasPermission("customer:view") ||
    hasPermission("claim:view") ||
    hasPermission("audit:view");
  const claimReferences = hasPermission("claim:view")
    ? dashboard.claimReferenceItems
    : [];

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell breadcrumbs={[{ label: "Main Dashboard" }]}>
        <div className="space-y-6">
          <PageHeader
            title={`Welcome back, ${currentUser?.firstName ?? "Member"}`}
            description={
              currentUser?.roles.join(" · ") ?? "AcciSure staff portal"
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
              Date range filters activity only. Snapshot KPIs use today (
              <span className="font-mono">{today}</span>).
            </p>
          </section>

          {!isHydrated ? (
            <PageLoader label="Loading operational dashboard..." />
          ) : (
            <>
              <KpiStrip cards={kpiCards} />

              <div className="grid gap-6 lg:grid-cols-2">
                <WorkQueuePanel items={workQueues} />
                <ActivityPanel
                  items={showInsuranceActivity ? dashboard.activity : []}
                />
              </div>

              <ClaimReferenceList items={claimReferences} />

              <QuickActions actions={quickActions} />
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
