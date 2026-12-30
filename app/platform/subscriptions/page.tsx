"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  PageLoader,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  invoiceStatusLabel,
  nestApplyGrace,
  nestApplyPlanChange,
  nestBillingOverview,
  nestChargeSubscription,
  nestCompanyUsage,
  nestConfirmCancel,
  nestExtendTrial,
  nestInvoicePdf,
  nestListPlans,
  nestListSubscriptions,
  nestVerifyBankPayment,
  nestRejectBankPayment,
  nestRefundPayment,
  nestReactivateSubscription,
  nestSuspendSubscription,
  nestUpdateSubscription,
  subscriptionStatusLabel,
  type NestBillingOverview,
  type NestBillingPlan,
  type NestSubscription,
  type NestUsage,
  type NestUsageMeter,
} from "@/app/lib/billing-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { meterCopy, metersFromUsage } from "@/app/lib/usage-meter";
import {
  changeCompanyPlan,
  markCompanyPastDue,
  displaySubscriptionStatus,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";
import { usePlatformWorkspaces } from "@/app/lib/use-platform-workspaces";

function meterBar(label: string, meter: NestUsageMeter) {
  const width = meter.percent ?? 0;
  const tone =
    meter.warning === "reached"
      ? "bg-error"
      : meter.warning === "approaching"
        ? "bg-warning"
        : "bg-navy";
  return (
    <li className="space-y-1.5 py-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-navy/80">{label}</span>
        <span
          className={
            meter.warning === "reached"
              ? "font-semibold text-error"
              : meter.warning === "approaching"
                ? "font-medium text-warning"
                : "text-navy"
          }
        >
          {meterCopy(meter)}
        </span>
      </div>
      {meter.warning === "unlimited" ? (
        <p className="text-xs text-navy/50">No cap on this plan.</p>
      ) : (
        <div className="h-2 overflow-hidden rounded-full bg-navy/10">
          <div className={`h-full ${tone}`} style={{ width: `${width}%` }} />
        </div>
      )}
    </li>
  );
}

function nextPlanCode(current: string, plans: NestBillingPlan[]): string {
  const active = plans.filter((plan) => plan.active);
  const codes = (active.length ? active : plans).map((plan) => plan.code);
  if (codes.length === 0) return current;
  const index = codes.indexOf(current);
  return codes[(index + 1) % codes.length] ?? codes[0] ?? current;
}

function NestSubscriptions() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const focusId = searchParams.get("company");
  const [rows, setRows] = useState<NestSubscription[]>([]);
  const [plans, setPlans] = useState<NestBillingPlan[]>([]);
  const [overview, setOverview] = useState<NestBillingOverview | null>(null);
  const [selectedId, setSelectedId] = useState(focusId ?? "");
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<NestUsage | null>(null);
  const [usageError, setUsageError] = useState("");

  const refresh = useCallback(async () => {
    const [nextRows, nextPlans, nextOverview] = await Promise.all([
      nestListSubscriptions(),
      nestListPlans(),
      nestBillingOverview(),
    ]);
    setRows(nextRows);
    setPlans(nextPlans);
    setOverview(nextOverview);
  }, []);

  useEffect(() => {
    void refresh().catch((error) => {
      showToast({
        type: "error",
        title: "Unable to load subscriptions",
        message: nestErrorMessage(error),
      });
    });
  }, [refresh, showToast]);

  const ordered = useMemo(() => {
    if (!focusId) return rows;
    return [...rows].sort((a, b) => {
      if (a.companyId === focusId) return -1;
      if (b.companyId === focusId) return 1;
      return a.companyName.localeCompare(b.companyName);
    });
  }, [focusId, rows]);

  const selected =
    ordered.find((row) => row.companyId === selectedId) ?? ordered[0];

  useEffect(() => {
    const companyId = selected?.companyId;
    if (!companyId) {
      setUsage(null);
      setUsageError("");
      return;
    }
    let cancelled = false;
    setUsage(null);
    setUsageError("");
    void nestCompanyUsage(companyId)
      .then((row) => {
        if (!cancelled) setUsage(row);
      })
      .catch((error) => {
        if (!cancelled) {
          setUsage(null);
          setUsageError(nestErrorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.companyId, rows]);

  async function run(label: string, work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
      await refresh();
      showToast({ type: "success", title: label, message: selected?.companyName ?? "" });
    } catch (error) {
      showToast({ type: "error", title: label, message: nestErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  const columns: DataTableColumn<NestSubscription>[] = [
    {
      key: "name",
      header: "Company",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.companyId)}>
          <p className="font-semibold text-navy">{row.companyName}</p>
          <p className="text-[11px] text-navy/55">
            {row.currentPeriodEnd
              ? `Renews ${new Date(row.currentPeriodEnd).toLocaleDateString()}`
              : row.trialEndsAt
                ? `Trial until ${new Date(row.trialEndsAt).toLocaleDateString()}`
                : "No renewal date"}
          </p>
        </button>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (row) => <StatusBadge status={row.planName} />,
    },
    {
      key: "subscriptionStatus",
      header: "Status",
      render: (row) => <StatusBadge status={subscriptionStatusLabel(row.status)} showDot />,
    },
    {
      key: "actions",
      header: "Billing",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Plan updated", () =>
                nestUpdateSubscription(row.companyId, {
                  planCode: nextPlanCode(row.planCode, plans),
                }).then(() => undefined)
              );
            }}
          >
            Change plan
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Marked past due", () =>
                nestUpdateSubscription(row.companyId, { status: "PAST_DUE" }).then(
                  () => undefined
                )
              );
            }}
          >
            Mark past due
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Invoice issued", () =>
                nestChargeSubscription(row.companyId).then(() => undefined)
              );
            }}
          >
            Issue invoice
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Suspended", () =>
                nestSuspendSubscription(row.companyId).then(() => undefined)
              );
            }}
          >
            Suspend
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Reactivated", () =>
                nestReactivateSubscription(row.companyId).then(() => undefined)
              );
            }}
          >
            Reactivate
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Trial extended", () =>
                nestExtendTrial(row.companyId, 14).then(() => undefined)
              );
            }}
          >
            Extend trial
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              setSelectedId(row.companyId);
              void run("Grace applied", () =>
                nestApplyGrace(row.companyId, 7).then(() => undefined)
              );
            }}
          >
            Grace
          </Button>
          {row.pendingPlanCode ? (
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => {
                setSelectedId(row.companyId);
                void run("Plan change applied", () =>
                  nestApplyPlanChange(row.companyId).then(() => undefined)
                );
              }}
            >
              Apply change
              {row.pendingChange?.extraUsers ? ` +${row.pendingChange.extraUsers} seats` : ""}
            </Button>
          ) : null}
          {row.cancelRequestedAt ? (
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => {
                setSelectedId(row.companyId);
                void run("Cancellation confirmed", () =>
                  nestConfirmCancel(row.companyId).then(() => undefined)
                );
              }}
            >
              Confirm cancel
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions & Billing"
        description="Manage each insurance company's subscription to AcciSure, including trial usage after registration. Catalog prices stay public; agreed amounts and usage stay on this dashboard."
      />
      {overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Companies", overview.counts.companies],
            ["Trial", overview.counts.trialing],
            ["Active", overview.counts.active],
            ["Expired", overview.counts.expired],
            ["Suspended", overview.counts.suspended],
            ["Payment pending", overview.counts.paymentPending],
            ["Paid (ETB)", overview.revenue.paidInvoiceTotal],
            ["Outstanding (ETB)", overview.revenue.outstandingOpen],
            ["MRR", overview.revenue.mrr.toFixed(2)],
            ["ARR", overview.revenue.arr.toFixed(2)],
            ["Failed payments", overview.revenue.failedPayments],
          ].map(([label, value]) => (
            <div key={String(label)} className={`${panel} p-4`}>
              <p className="text-xs text-navy/55">{label}</p>
              <p className="mt-1 text-lg font-semibold text-navy">{value}</p>
            </div>
          ))}
        </div>
      )}
      <DataTable
        data={ordered}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No subscriptions"
        emptyDescription="Company subscriptions appear after a workspace is approved."
      />
      {selected && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">
            Actual usage · {selected.companyName}
          </h2>
          <p className="mt-1 text-xs text-navy/55">
            Live employee, customer, vehicle, policy, and claims meters for this
            company. These figures stay on the Super Admin dashboard.
          </p>
          {usageError ? (
            <p className="mt-3 text-sm text-error">{usageError}</p>
          ) : !usage ? (
            <p className="mt-3 text-sm text-navy/60">Loading usage…</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy/10">
              {meterBar("Employees", metersFromUsage(usage).users)}
              {meterBar("Customers", metersFromUsage(usage).customers)}
              {meterBar("Vehicles", metersFromUsage(usage).vehicles)}
              {meterBar("Policies", metersFromUsage(usage).policies)}
              {meterBar("Claims this month", metersFromUsage(usage).claims)}
              {usage.limits?.maxStorageMb != null ? (
                <li className="py-3 text-sm text-navy/75">
                  Storage limit: {usage.limits.maxStorageMb.toLocaleString()} MB
                </li>
              ) : (
                <li className="py-3 text-sm text-navy/75">Storage limit: unlimited</li>
              )}
            </ul>
          )}
        </section>
      )}
      {selected && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">
            Invoices · {selected.companyName}
          </h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {selected.invoices.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-navy/80">
                  {entry.referenceNumber} · {entry.amount} {entry.currency} ·{" "}
                  {invoiceStatusLabel(entry.status)}
                </span>
                <span className="flex items-center gap-2">
                  {entry.status === "OPEN" ? (
                    <>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={busy}
                        onClick={() =>
                          void run("Bank payment verified", () =>
                            nestVerifyBankPayment(entry.id).then(() => undefined)
                          )
                        }
                      >
                        Verify bank
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={busy}
                        onClick={() => {
                          const reason = window.prompt("Rejection reason");
                          if (!reason) return;
                          void run("Bank payment rejected", () =>
                            nestRejectBankPayment(entry.id, reason).then(() => undefined)
                          );
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}
                  {entry.status === "PAID" ? (
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={busy}
                      onClick={() => {
                        const reason = window.prompt("Refund reason");
                        if (!reason) return;
                        void run("Payment refunded", () =>
                          nestRefundPayment(entry.id, reason).then(() => undefined)
                        );
                      }}
                    >
                      Refund
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      void nestInvoicePdf(entry.id, "platform").then((blob) => {
                        const url = URL.createObjectURL(blob);
                        window.open(url, "_blank", "noopener,noreferrer");
                      })
                    }
                  >
                    PDF
                  </Button>
                  <span className="text-xs text-navy/50">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </span>
              </li>
            ))}
            {selected.invoices.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No invoices yet.</li>
            )}
          </ul>
        </section>
      )}
      {selected && (
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-navy">
            Custom pricing · {selected.companyName}
          </h2>
          <p className="text-xs text-navy/55">
            Negotiated ETB amounts and limits apply only to this company.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => {
                const monthly = window.prompt(
                  "Agreed monthly price (ETB)",
                  String(selected.agreedMonthlyPriceEtb ?? "")
                );
                if (monthly == null || monthly.trim() === "") return;
                void run("Custom monthly price saved", () =>
                  nestUpdateSubscription(selected.companyId, {
                    agreedMonthlyPriceEtb: Number(monthly),
                  }).then(() => undefined)
                );
              }}
            >
              Set monthly price
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => {
                const yearly = window.prompt(
                  "Agreed yearly price (ETB)",
                  String(selected.agreedYearlyPriceEtb ?? "")
                );
                if (yearly == null || yearly.trim() === "") return;
                void run("Custom yearly price saved", () =>
                  nestUpdateSubscription(selected.companyId, {
                    agreedYearlyPriceEtb: Number(yearly),
                  }).then(() => undefined)
                );
              }}
            >
              Set yearly price
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => {
                const users = window.prompt("Employee account override");
                if (users == null || users.trim() === "") return;
                void run("Employee limit saved", () =>
                  nestUpdateSubscription(selected.companyId, {
                    maxUsersOverride: Number(users),
                  }).then(() => undefined)
                );
              }}
            >
              Employee capacity
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function DemoSubscriptions() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const focusId = searchParams.get("company");
  const workspaces = usePlatformWorkspaces();
  const [selectedId, setSelectedId] = useState(focusId ?? "");

  const rows = useMemo(() => {
    if (!focusId) return workspaces;
    return [...workspaces].sort((a, b) => {
      if (a.id === focusId) return -1;
      if (b.id === focusId) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [focusId, workspaces]);

  const selected = workspaces.find((row) => row.id === selectedId) ?? rows[0];

  const columns: DataTableColumn<PlatformCompanyWorkspace>[] = [
    {
      key: "name",
      header: "Company",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
          <p className="font-semibold text-navy">{row.name}</p>
          <p className="text-[11px] text-navy/55">Renews {row.renewalDate}</p>
        </button>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (row) => <StatusBadge status={row.plan} />,
    },
    {
      key: "subscriptionStatus",
      header: "Status",
      render: (row) => <StatusBadge status={displaySubscriptionStatus(row)} showDot />,
    },
    {
      key: "actions",
      header: "Billing",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              changeCompanyPlan(row.id);
              setSelectedId(row.id);
              showToast({ type: "success", title: "Plan updated", message: row.name });
            }}
          >
            Change plan
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              markCompanyPastDue(row.id);
              setSelectedId(row.id);
              showToast({ type: "warning", title: "Marked past due", message: row.name });
            }}
          >
            Mark past due
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions & Billing"
        description="Manage each insurance company's subscription to AcciSure. This is separate from claim payments a company makes to its own customers."
      />
      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No subscriptions"
        emptyDescription="Company subscriptions appear after a workspace is created."
      />
      {selected && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Billing history · {selected.name}</h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {selected.billingHistory.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-navy/80">{entry.summary}</span>
                <span className="text-xs text-navy/50">{new Date(entry.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SubscriptionsContent() {
  return isBackendAuthConfigured() ? <NestSubscriptions /> : <DemoSubscriptions />;
}

export default function PlatformSubscriptionsPage() {
  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Subscriptions & Billing" }]}>
        <Suspense fallback={<PageLoader label="Loading subscriptions…" />}>
          <SubscriptionsContent />
        </Suspense>
      </AppShell>
    </RoleGuard>
  );
}
