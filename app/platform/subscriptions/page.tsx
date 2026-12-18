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
  nestChargeSubscription,
  nestListPlans,
  nestListSubscriptions,
  nestUpdateSubscription,
  subscriptionStatusLabel,
  type NestBillingPlan,
  type NestSubscription,
} from "@/app/lib/billing-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  changeCompanyPlan,
  markCompanyPastDue,
  displaySubscriptionStatus,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";
import { usePlatformWorkspaces } from "@/app/lib/use-platform-workspaces";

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
  const [selectedId, setSelectedId] = useState(focusId ?? "");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [nextRows, nextPlans] = await Promise.all([
      nestListSubscriptions(),
      nestListPlans(),
    ]);
    setRows(nextRows);
    setPlans(nextPlans);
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
              void run("Payment collected", () =>
                nestChargeSubscription(row.companyId).then(() => undefined)
              );
            }}
          >
            Collect payment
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
        data={ordered}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No subscriptions"
        emptyDescription="Company subscriptions appear after a workspace is approved."
      />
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
                <span className="text-xs text-navy/50">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {selected.invoices.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No invoices yet.</li>
            )}
          </ul>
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
