"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CreditCard } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  DataTable,
  type DataTableColumn,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import {
  readPlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

function SubscriptionsContent() {
  const searchParams = useSearchParams();
  const focusId = searchParams.get("company");
  const [workspaces] = useState(() => readPlatformWorkspaces());

  const rows = useMemo(() => {
    if (!focusId) return workspaces;
    return [...workspaces].sort((a, b) => {
      if (a.id === focusId) return -1;
      if (b.id === focusId) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [focusId, workspaces]);

  const pastDue = workspaces.filter((w) => w.subscriptionStatus === "Past Due").length;

  const columns: DataTableColumn<PlatformCompanyWorkspace>[] = [
    {
      key: "name",
      header: "Company",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">
            {row.name}
            {row.id === focusId ? (
              <span className="ml-2 text-xs font-medium text-primary">Selected</span>
            ) : null}
          </p>
          <p className="font-mono text-[11px] text-navy/55">{row.id}</p>
        </div>
      ),
    },
    {
      key: "subscriptionStatus",
      header: "Billing Status",
      render: (row) => <StatusBadge status={row.subscriptionStatus} showDot />,
    },
    {
      key: "status",
      header: "Workspace",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "updatedAt",
      header: "Last change",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {new Date(row.updatedAt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions & Compliance"
        description="Track each insurance company's AcciSure subscription separately from the claim payments that company makes to its own customers."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
            <CreditCard className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            {pastDue} past due
          </span>
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No subscriptions"
        emptyDescription="Company subscriptions appear after a workspace is activated."
      />
    </div>
  );
}

export default function PlatformSubscriptionsPage() {
  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Subscriptions" }]}>
        <Suspense fallback={<PageLoader label="Loading subscriptions…" />}>
          <SubscriptionsContent />
        </Suspense>
      </AppShell>
    </RoleGuard>
  );
}
