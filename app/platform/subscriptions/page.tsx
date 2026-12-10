"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreditCard } from "lucide-react";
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
import {
  changeCompanyPlan,
  markCompanyPastDue,
  readPlatformWorkspaces,
  displaySubscriptionStatus,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

function SubscriptionsContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const focusId = searchParams.get("company");
  const [workspaces, setWorkspaces] = useState(() => readPlatformWorkspaces());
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
              setWorkspaces(changeCompanyPlan(row.id));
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
              setWorkspaces(markCompanyPastDue(row.id));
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
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
            <CreditCard className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            Active · Trial · Past Due · Suspended
          </span>
        }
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
