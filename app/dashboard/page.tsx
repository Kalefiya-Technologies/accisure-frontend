"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bell,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  DollarSign,
  FilePlus2,
  FileText,
  Hourglass,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
  Wrench,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { fetchAuthorizedDashboard } from "@/app/lib/api-client";
import {
  DateRangeValue,
  computePresetDateRange,
  getLocalTimeZone,
} from "@/app/lib/date-utils";
import type {
  DashboardActivityItem,
  DashboardConfigResponse,
  DashboardNotification,
  DashboardPendingTask,
  DashboardQuickAction,
  DashboardRecentClaim,
  StatusTone,
} from "@/app/lib/dashboard-types";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DashboardChartCard,
  DataTable,
  DataTableColumn,
  DateRangeFilter,
  EmptyState,
  PageHeader,
  PageLoader,
  Pagination,
  StatusBadge,
  useToast,
} from "@/app/components/ui";

const TONE_ICON_BG: Record<StatusTone, string> = {
  success: "bg-success/12 text-success",
  warning: "bg-warning/20 text-navy",
  error: "bg-error/12 text-error",
  info: "bg-primary/12 text-primary",
  accent: "bg-accent/15 text-accent",
  neutral: "bg-navy/10 text-navy",
};

const WIDGET_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  users: Users,
  "user-check": UserCheck,
  "user-x": UserX,
  clock: Clock,
  shield: ShieldCheck,
  claims: FileText,
  "file-plus": FilePlus2,
  search: Search,
  check: CheckCircle2,
  "x-circle": XCircle,
  policies: ShieldCheck,
  "badge-check": BadgeCheck,
  assessments: ClipboardCheck,
  activity: Activity,
  // Legacy API key kept for compatibility; rendered with a neutral icon.
  sparkles: ClipboardCheck,
  alert: AlertTriangle,
  investigations: SearchCheck,
  reports: FileText,
  repairs: Wrench,
  hourglass: Hourglass,
  finance: DollarSign,
};

export default function DashboardPage() {
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const {
    notifications: liveNotifications,
    unreadCount,
    wsStatus,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const { showToast } = useToast();

  const [selectedNotif, setSelectedNotif] =
    useState<DashboardNotification | null>(null);
  const [confirmQuickAction, setConfirmQuickAction] =
    useState<DashboardQuickAction | null>(null);
  const [authorizingActionId, setAuthorizingActionId] = useState<string | null>(
    null
  );

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    computePresetDateRange("all", getLocalTimeZone())
  );
  const fromDate = dateRange.from;
  const toDate = dateRange.to;
  const timezone = dateRange.timezone;

  const [config, setConfig] = useState<DashboardConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [claimsPage, setClaimsPage] = useState(1);

  useEffect(() => {
    const triggerRefresh = () => setRefreshTick((t) => t + 1);
    window.addEventListener("accisure:claims-updated", triggerRefresh);
    return () =>
      window.removeEventListener("accisure:claims-updated", triggerRefresh);
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const controller = new AbortController();

    fetchAuthorizedDashboard(
      {
        userId: currentUser.id,
        fullName: `${currentUser.firstName} ${currentUser.lastName}`,
        roles: currentUser.roles,
        permissions: effectivePermissions,
        from: fromDate,
        to: toDate,
        timezone,
      },
      controller.signal
    )
      .then((res) => {
        setConfig(res);
        setError(null);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve dashboard information from server."
          );
        }
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });

    return () => controller.abort();
  }, [currentUser, effectivePermissions, fromDate, toDate, timezone, refreshTick]);

  const handleDateRangeApply = useCallback((next: DateRangeValue) => {
    setRefreshing(true);
    setClaimsPage(1);
    setDateRange(next);
  }, []);

  const handleRefresh = useCallback(() => {
    if (!currentUser) return;
    setRefreshing(true);
    setError(null);
    fetchAuthorizedDashboard({
      userId: currentUser.id,
      fullName: `${currentUser.firstName} ${currentUser.lastName}`,
      roles: currentUser.roles,
      permissions: effectivePermissions,
      from: fromDate,
      to: toDate,
      timezone,
    })
      .then((res) => {
        setConfig(res);
        showToast({
          type: "success",
          title: "Dashboard refreshed",
          message: "Latest authorized operational data loaded.",
        });
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to retrieve dashboard information from server."
        );
      })
      .finally(() => {
        setRefreshing(false);
      });
  }, [currentUser, effectivePermissions, fromDate, toDate, timezone, showToast]);

  const executeQuickAction = useCallback(
    async (action: DashboardQuickAction) => {
      if (!currentUser) return;
      setAuthorizingActionId(action.id);
      const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
        /\/$/,
        ""
      );

      try {
        const res = await fetch(`${apiBase}/api/actions/authorize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: currentUser.id,
            actionId: action.id,
            permissions: effectivePermissions,
          }),
          cache: "no-store",
        });

        if (res.status === 403 || res.status === 401) {
          showToast({
            type: "error",
            title: "Operation not authorized",
            message: "Backend authorization denied this quick action.",
          });
          router.push("/403");
          return;
        }

        if (!res.ok) {
          throw new Error("Authorization check failed");
        }

        const data = (await res.json()) as { authorized?: boolean };
        if (data.authorized) {
          router.push(action.href);
        } else {
          router.push("/403");
        }
      } catch {
        showToast({
          type: "error",
          title: "Unable to verify action",
          message: "Please retry in a moment.",
        });
      } finally {
        setAuthorizingActionId(null);
        setConfirmQuickAction(null);
      }
    },
    [currentUser, effectivePermissions, router, showToast]
  );

  function handleQuickActionClick(action: DashboardQuickAction) {
    if (!permSet.has(action.requiredPermission)) {
      showToast({
        type: "error",
        title: "Unauthorized action",
        message: "You do not hold permission for this operation.",
      });
      return;
    }
    if (action.requiresConfirmation) {
      setConfirmQuickAction(action);
      return;
    }
    executeQuickAction(action);
  }

  const PRIORITY_WEIGHT: Record<"High" | "Medium" | "Low", number> = {
    High: 0,
    Medium: 1,
    Low: 2,
  };

  const permSet = new Set<string>(effectivePermissions);

  const prioritizedTasks = (config?.pendingTasks ?? [])
    .filter((t) => permSet.has(t.requiredPermission))
    .slice()
    .sort((a, b) => {
      const wa = a.priority ? PRIORITY_WEIGHT[a.priority] : 3;
      const wb = b.priority ? PRIORITY_WEIGHT[b.priority] : 3;
      if (wa !== wb) return wa - wb;
      const da = a.dueDate ?? "9999-12-31";
      const db = b.dueDate ?? "9999-12-31";
      return da.localeCompare(db);
    });

  const taskColumns: DataTableColumn<DashboardPendingTask>[] = [
    {
      key: "id",
      header: "Task ID",
      sortable: true,
      sortValue: (t) => t.id,
      render: (t) => (
        <span className="font-mono text-xs font-bold text-primary">{t.id}</span>
      ),
    },
    {
      key: "title",
      header: "Task Title",
      sortable: true,
      sortValue: (t) => t.title,
      render: (t) => (
        <div>
          <p className="font-semibold text-navy">{t.title}</p>
          <p className="text-[11px] text-navy/60">{t.category}</p>
        </div>
      ),
    },
    {
      key: "relatedRecord",
      header: "Related Record",
      sortable: true,
      sortValue: (t) => t.relatedRecord,
      render: (t) => (
        <span className="font-mono text-xs font-medium text-navy/85">
          {t.relatedRecord}
        </span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      sortable: true,
      sortValue: (t) => (t.priority ? PRIORITY_WEIGHT[t.priority] : 3),
      render: (t) =>
        t.priority ? (
          <StatusBadge
            status={t.priority}
            tone={
              t.priority === "High"
                ? "error"
                : t.priority === "Medium"
                ? "warning"
                : "neutral"
            }
            showIcon={false}
          />
        ) : (
          <span className="text-xs text-navy/45">&mdash;</span>
        ),
    },
    {
      key: "assignedDate",
      header: "Assigned Date",
      sortable: true,
      sortValue: (t) => t.assignedDate,
      render: (t) => (
        <span className="font-mono text-xs text-navy/75">
          {t.assignedDate}
        </span>
      ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      sortable: true,
      sortValue: (t) => t.dueDate ?? "9999-12-31",
      render: (t) => (
        <span className="font-mono text-xs text-navy/75">
          {t.dueDate ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (t) => {
        const targetPerm = t.targetPermission ?? t.requiredPermission;
        if (!permSet.has(targetPerm)) {
          return <span className="text-xs text-navy/45">Restricted</span>;
        }
        return (
          <Link href={t.href}>
            <ActionButton intent="view" size="xs">
              Open
            </ActionButton>
          </Link>
        );
      },
    },
  ];

  const chronologicalActivities = (config?.recentActivities ?? [])
    .filter((act) => permSet.has(act.requiredPermission))
    .slice()
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const activityColumns: DataTableColumn<DashboardActivityItem>[] = [
    {
      key: "description",
      header: "Activity Description",
      sortable: true,
      sortValue: (a) => a.description,
      render: (a) => (
        <span className="font-semibold text-navy">{a.description}</span>
      ),
    },
    {
      key: "user",
      header: "User",
      sortable: true,
      sortValue: (a) => a.actor ?? "",
      render: (a) => {
        if (a.actorPermission && !permSet.has(a.actorPermission)) {
          return <span className="text-xs text-navy/45">Restricted</span>;
        }
        return (
          <span className="text-xs font-medium text-navy/80">
            {a.actor ?? "System"}
          </span>
        );
      },
    },
    {
      key: "module",
      header: "Module",
      sortable: true,
      sortValue: (a) => a.module,
      render: (a) => (
        <span className="rounded-md bg-page px-2 py-0.5 text-xs font-semibold text-navy/75">
          {a.module}
        </span>
      ),
    },
    {
      key: "relatedRecord",
      header: "Related Record",
      sortable: true,
      sortValue: (a) => a.relatedRecord,
      render: (a) => {
        const targetPerm = a.targetPermission ?? a.requiredPermission;
        if (a.href && permSet.has(targetPerm)) {
          return (
            <Link
              href={a.href}
              className="font-mono text-xs font-bold text-primary hover:underline"
            >
              {a.relatedRecord}
            </Link>
          );
        }
        return (
          <span className="font-mono text-xs text-navy/75">
            {a.relatedRecord}
          </span>
        );
      },
    },
    {
      key: "occurredAt",
      header: "Date and Time",
      sortable: true,
      sortValue: (a) => a.occurredAt,
      render: (a) => (
        <span className="font-mono text-xs text-navy/75">{a.occurredAt}</span>
      ),
    },
    {
      key: "activityType",
      header: "Activity Type",
      sortable: true,
      sortValue: (a) => a.activityType,
      render: (a) => <StatusBadge status={a.activityType} showIcon={false} />,
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (a) => {
        const targetPerm = a.targetPermission ?? a.requiredPermission;
        if (!a.href || !permSet.has(targetPerm)) {
          return <span className="text-xs text-navy/45">&mdash;</span>;
        }
        return (
          <Link href={a.href}>
            <ActionButton intent="view" size="xs">
              Open
            </ActionButton>
          </Link>
        );
      },
    },
  ];

  const authorizedClaims = (config?.recentClaims ?? [])
    .filter((c) => !c.requiredPermission || permSet.has(c.requiredPermission))
    .slice()
    .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));

  const claimsPageSize = 5;
  const pagedClaims = authorizedClaims.slice(
    (claimsPage - 1) * claimsPageSize,
    claimsPage * claimsPageSize
  );

  const claimColumns: DataTableColumn<DashboardRecentClaim>[] = [
    {
      key: "claimNumber",
      header: "Claim Number",
      sortable: true,
      sortValue: (c) => c.claimNumber,
      render: (c) => (
        <span className="font-mono text-xs font-bold text-primary">
          {c.claimNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      sortable: true,
      sortValue: (c) => c.customer,
      render: (c) => (
        <span className="text-xs font-semibold text-navy">{c.customer}</span>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      sortable: true,
      sortValue: (c) => c.vehicle,
      render: (c) => (
        <span className="text-xs text-navy/80">{c.vehicle}</span>
      ),
    },
    {
      key: "accidentDate",
      header: "Accident Date",
      sortable: true,
      sortValue: (c) => c.accidentDate,
      render: (c) => (
        <span className="font-mono text-xs text-navy/75">
          {c.accidentDate}
        </span>
      ),
    },
    {
      key: "submissionDate",
      header: "Submission Date",
      sortable: true,
      sortValue: (c) => c.submissionDate,
      render: (c) => (
        <span className="font-mono text-xs text-navy/75">
          {c.submissionDate}
        </span>
      ),
    },
    {
      key: "status",
      header: "Claim Status",
      sortable: true,
      sortValue: (c) => c.status,
      render: (c) => <StatusBadge status={c.status} />,
    },
    {
      key: "lastUpdated",
      header: "Last Updated",
      sortable: true,
      sortValue: (c) => c.lastUpdated,
      render: (c) => (
        <span className="font-mono text-xs text-navy/75">
          {c.lastUpdated}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (c) => {
        const targetPerm = c.targetPermission ?? "claim:view";
        if (!permSet.has(targetPerm)) {
          return <span className="text-xs text-navy/45">Restricted</span>;
        }
        return (
          <Link href={c.href ?? "/claims"}>
            <ActionButton intent="view" size="xs">
              View
            </ActionButton>
          </Link>
        );
      },
    },
  ];

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell
        breadcrumbs={[{ label: "Main Dashboard" }]}
        navigationGroupsOverride={config?.navigationGroups}
        notificationsOverride={config?.notifications}
      >
        <div className="space-y-6">
          {/* Area 1: Header (Welcome message, user profile, notifications) */}
          {(!config || config.layout.header) && (
            <PageHeader
              title={`Welcome back, ${currentUser?.firstName ?? "Member"}`}
              description={`${
                currentUser?.roles.join(" · ") ?? "AcciSure Member"
              }${
                config?.layout.workArea
                  ? ` · ${prioritizedTasks.length} open tasks`
                  : ""
              }`}
              badge={
                currentUser ? (
                  <StatusBadge status={currentUser.status} showDot />
                ) : null
              }
              actions={
                <Button
                  variant="outline"
                  size="md"
                  loading={refreshing}
                  onClick={handleRefresh}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Refresh
                </Button>
              }
            />
          )}

          {/* Area 8: Filters (Date filters) */}
          {(!config || config.layout.filters) && (
            <section className="flex flex-col justify-between gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs sm:flex-row sm:items-center">
              <DateRangeFilter
                value={dateRange}
                onApply={handleDateRangeApply}
              />
              <div className="flex items-center gap-3 text-[11px] font-medium text-navy/55">
                {refreshing && (
                  <span className="inline-flex items-center gap-1.5 text-primary">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Updating...
                  </span>
                )}
                {config?.generatedAt && (
                  <span>
                    Synced:{" "}
                    {new Date(config.generatedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
            </section>
          )}

          {error && (
            <div className="space-y-3">
              <AlertBanner
                type="error"
                title="Dashboard Data Unavailable"
                message={error}
              />
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Retry
                </Button>
              </div>
            </div>
          )}

          {loading && !config ? (
            <PageLoader label="Loading authorized dashboard modules..." />
          ) : config ? (
            <>
              {/* Area 2: Overview (Summary Statistic Cards) */}
              {config.layout.overview &&
                (() => {
                  const authorizedCards = config.summaryCards.filter((card) =>
                    permSet.has(card.requiredPermission)
                  );
                  if (authorizedCards.length === 0) return null;

                return (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                        Summary Statistics
                      </h2>
                      <span className="text-xs text-navy/55">
                        {authorizedCards.length} authorized metrics
                      </span>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {authorizedCards.map((card) => {
                        const Icon =
                          WIDGET_ICON_MAP[card.iconKey] ?? ShieldCheck;
                        const targetPerm =
                          card.targetPermission ?? card.requiredPermission;
                        const canNavigate =
                          Boolean(card.href) && permSet.has(targetPerm);
                        const formattedValue =
                          typeof card.value === "number"
                            ? card.value.toLocaleString()
                            : card.value;

                        return (
                          <article
                            key={card.id}
                            className="flex flex-col justify-between rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs transition hover:border-primary/30"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-xs font-semibold text-navy/75">
                                  {card.label}
                                </p>
                                <span
                                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                    TONE_ICON_BG[card.tone]
                                  }`}
                                >
                                  <Icon className="h-4.5 w-4.5" />
                                </span>
                              </div>

                              <div className="mt-2.5 flex flex-wrap items-baseline gap-2.5">
                                <p className="text-3xl font-bold tracking-tight text-navy">
                                  {formattedValue}
                                </p>
                                {card.statusIndicator && (
                                  <StatusBadge
                                    status={card.statusIndicator}
                                    tone={card.statusTone ?? card.tone}
                                    showIcon={false}
                                  />
                                )}
                              </div>

                              <p className="mt-1.5 text-[11px] text-navy/60">
                                {card.subtitle}
                              </p>
                            </div>

                            {canNavigate && card.href && (
                              <div className="mt-4 border-t border-navy/8 pt-3">
                                <Link
                                  href={card.href}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition hover:underline"
                                >
                                  Open module
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })()}

              {/* Area 7: Shortcuts (Quick Actions) */}
              {config.layout.shortcuts &&
                (() => {
                  const authorizedActions = config.quickActions.filter(
                    (action) => permSet.has(action.requiredPermission)
                  );
                  if (authorizedActions.length === 0) return null;

                return (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                        Quick Actions
                      </h2>
                      <span className="text-xs text-navy/55">
                        Backend-verified shortcuts
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {authorizedActions.map((action) => {
                        const Icon =
                          WIDGET_ICON_MAP[action.iconKey] ?? ArrowRight;
                        const isChecking = authorizingActionId === action.id;

                        return (
                          <button
                            key={action.id}
                            type="button"
                            disabled={isChecking}
                            onClick={() => handleQuickActionClick(action)}
                            className="group flex items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-card p-4 text-left shadow-2xs transition hover:border-primary/40 hover:shadow-sm disabled:opacity-60"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                  TONE_ICON_BG[action.tone]
                                }`}
                              >
                                <Icon className="h-5 w-5" />
                              </span>
                              <div>
                                <p className="text-sm font-bold text-navy group-hover:text-primary">
                                  {action.label}
                                </p>
                                <p className="text-xs text-navy/60">
                                  {action.description}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-navy/40 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })()}

              {/* Area 3: Analytics (Charts & Graphs) */}
              {config.layout.analytics &&
                (() => {
                  const authorizedCharts = config.charts.filter((chart) =>
                    permSet.has(chart.requiredPermission)
                  );
                  if (authorizedCharts.length === 0) return null;

                  return (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                          Charts &amp; Graphs
                        </h2>
                        {(fromDate || toDate) && (
                          <span className="text-xs text-navy/60">
                            Filtered: {fromDate || "Start"} &ndash;{" "}
                            {toDate || "Today"}
                          </span>
                        )}
                      </div>
                      <div className="grid gap-5 lg:grid-cols-2">
                        {authorizedCharts.map((chart) => (
                          <DashboardChartCard
                            key={chart.id}
                            chart={chart}
                            emptyMessage={
                              fromDate || toDate
                                ? "No data recorded for the selected date range."
                                : "No operational data available yet."
                            }
                          />
                        ))}
                      </div>
                    </section>
                  );
                })()}

              {/* Area 4: Work Area (Pending Task List) */}
              {config.layout.workArea && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                      Pending Task List ({prioritizedTasks.length})
                    </h2>
                    <span className="text-xs text-navy/55">
                      Ordered by priority &amp; due date
                    </span>
                  </div>
                  <DataTable
                    data={prioritizedTasks}
                    columns={taskColumns}
                    keyExtractor={(t) => t.id}
                    loading={refreshing}
                    emptyTitle="No pending tasks"
                    emptyDescription="Tasks assigned to your account or accessible by your permissions will appear here."
                  />
                </section>
              )}

              {/* Area 5: Records (Recent Claims or Role-Specific Records) */}
              {config.layout.records &&
                config.recordsSections
                  .filter((sec) => permSet.has(sec.requiredPermission))
                  .map((sec) => {
                    const secRecords =
                      sec.records && sec.records.length > 0
                        ? sec.records
                        : sec.id === "records-claims"
                        ? pagedClaims
                        : [];

                    return (
                      <section key={sec.id} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                            {sec.title} ({secRecords.length})
                          </h2>
                          <Link
                            href={sec.viewAllHref}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            {sec.viewAllLabel}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        <DataTable
                          data={secRecords}
                          columns={claimColumns}
                          keyExtractor={(c) => c.id}
                          loading={refreshing}
                          emptyTitle={sec.emptyTitle}
                          emptyDescription={sec.emptyDescription}
                        />
                        {sec.id === "records-claims" &&
                          authorizedClaims.length > claimsPageSize && (
                            <Pagination
                              currentPage={claimsPage}
                              totalItems={authorizedClaims.length}
                              pageSize={claimsPageSize}
                              onPageChange={setClaimsPage}
                            />
                          )}
                      </section>
                    );
                  })}

              {/* Area 6: Activity (Recent Activities) */}
              {config.layout.activity && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                      Recent Activities ({chronologicalActivities.length})
                    </h2>
                    <span className="text-xs text-navy/55">
                      Chronological order (newest first)
                    </span>
                  </div>
                  <DataTable
                    data={chronologicalActivities}
                    columns={activityColumns}
                    keyExtractor={(a) => a.id}
                    loading={refreshing}
                    emptyTitle="No recent activities"
                    emptyDescription="Authorized activity events retrieved from the backend for the selected date range will appear here."
                  />
                </section>
              )}

              {/* Live Notifications Panel */}
              {config.layout.notifications && permSet.has("notification:view") && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-navy/65">
                        Notifications ({unreadCount} Unread)
                      </h2>
                      {wsStatus === "connected" && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-success/12 px-2 py-0.5 text-[10px] font-semibold text-success">
                          <span className="h-1.5 w-1.5 rounded-full bg-success" />
                          Live updates
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all as read
                        </button>
                      )}
                      <Link
                        href="/operations/communication"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        View notification history
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  {liveNotifications.length === 0 ? (
                    <EmptyState
                      icon={<Bell className="h-5 w-5" />}
                      title="No notifications"
                      description="Real-time alerts and system event notifications will appear here without refreshing the page."
                    />
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {liveNotifications.slice(0, 6).map((n) => {
                        const canOpen =
                          Boolean(n.href) &&
                          permSet.has(n.targetPermission ?? n.requiredPermission);
                        return (
                          <article
                            key={n.id}
                            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-2xs ${
                              !n.read
                                ? "border-primary/25 bg-primary/5"
                                : "border-navy/10 bg-card"
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <StatusBadge status={n.type} showIcon={false} />
                                  <StatusBadge
                                    status={n.read ? "Read" : "Unread"}
                                    showDot
                                  />
                                </div>
                                <span className="font-mono text-[11px] text-navy/55">
                                  {n.createdAt}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-navy">
                                {n.title}
                              </h3>
                              <p className="text-xs leading-relaxed text-navy/75">
                                {n.message}
                              </p>
                              <p className="text-[11px] text-navy/60">
                                {n.relatedModule} &middot;{" "}
                                <span className="font-mono font-semibold">
                                  {n.relatedRecord}
                                </span>
                              </p>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-navy/8 pt-2.5">
                              {!n.read && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => markAsRead(n.id)}
                                >
                                  Mark as Read
                                </Button>
                              )}
                              <ActionButton
                                intent="view"
                                size="xs"
                                onClick={() => {
                                  markAsRead(n.id);
                                  setSelectedNotif({ ...n, read: true });
                                }}
                              />
                              {canOpen && n.href && (
                                <Link href={n.href}>
                                  <Button variant="primary" size="xs">
                                    Open Record
                                  </Button>
                                </Link>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </>
          ) : null}
        </div>

        {selectedNotif && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setSelectedNotif(null)}
          >
            <div
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-navy/10 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={selectedNotif.type} showIcon={false} />
                    <StatusBadge
                      status={selectedNotif.read ? "Read" : "Unread"}
                      showDot
                    />
                  </div>
                  <h2 className="text-base font-bold text-navy">
                    {selectedNotif.title}
                  </h2>
                </div>
                <ActionButton
                  intent="cancel"
                  size="xs"
                  iconOnly
                  onClick={() => setSelectedNotif(null)}
                />
              </div>

              <p className="text-sm leading-relaxed text-navy/80">
                {selectedNotif.message}
              </p>

              <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-page p-3.5 text-xs">
                <div>
                  <dt className="text-navy/55">Related Module</dt>
                  <dd className="mt-0.5 font-semibold text-navy">
                    {selectedNotif.relatedModule}
                  </dd>
                </div>
                <div>
                  <dt className="text-navy/55">Related Record</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-primary">
                    {selectedNotif.relatedRecord}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-navy/55">Date and Time</dt>
                  <dd className="mt-0.5 font-mono text-navy/80">
                    {selectedNotif.createdAt}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap justify-end gap-2">
                {selectedNotif.href &&
                  permSet.has(
                    selectedNotif.targetPermission ??
                      selectedNotif.requiredPermission
                  ) && (
                    <Link
                      href={selectedNotif.href}
                      onClick={() => setSelectedNotif(null)}
                    >
                      <Button variant="primary" size="sm">
                        Open Related Record
                      </Button>
                    </Link>
                  )}
                <ActionButton
                  intent="cancel"
                  size="sm"
                  onClick={() => setSelectedNotif(null)}
                >
                  Close
                </ActionButton>
              </div>
            </div>
          </div>
        )}
        {/* Quick Action Confirmation Dialog */}
        <ConfirmDialog
          open={Boolean(confirmQuickAction)}
          title={
            confirmQuickAction?.confirmTitle ??
            `Proceed with ${confirmQuickAction?.label ?? "action"}?`
          }
          description={
            confirmQuickAction?.confirmDescription ??
            "Confirm you want to execute this operation."
          }
          confirmLabel="Continue"
          intent="primary"
          loading={
            Boolean(confirmQuickAction) &&
            authorizingActionId === confirmQuickAction?.id
          }
          onConfirm={() => {
            if (confirmQuickAction) executeQuickAction(confirmQuickAction);
          }}
          onCancel={() => setConfirmQuickAction(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}
