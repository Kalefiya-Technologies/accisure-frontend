"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Eye } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import {
  readPlatformWorkspaces,
  setPlatformWorkspaceStatus,
  type PlatformCompanyWorkspace,
  type WorkspaceStatus,
} from "@/app/lib/platform-workspace";

export default function PlatformCompaniesPage() {
  const { showToast } = useToast();
  const [workspaces, setWorkspaces] = useState<PlatformCompanyWorkspace[]>(() =>
    readPlatformWorkspaces()
  );

  const columns: DataTableColumn<PlatformCompanyWorkspace>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Company",
        sortable: true,
        sortValue: (row) => row.name,
        render: (row) => (
          <div>
            <p className="font-semibold text-navy">{row.name}</p>
            <p className="font-mono text-[11px] text-navy/55">{row.id}</p>
          </div>
        ),
      },
      {
        key: "status",
        header: "Workspace Status",
        render: (row) => <StatusBadge status={row.status} showDot />,
      },
      {
        key: "subscriptionStatus",
        header: "Subscription",
        render: (row) => <StatusBadge status={row.subscriptionStatus} showDot />,
      },
      {
        key: "updatedAt",
        header: "Updated",
        sortable: true,
        sortValue: (row) => row.updatedAt,
        render: (row) => (
          <span className="text-xs text-navy/65">
            {new Date(row.updatedAt).toLocaleString()}
          </span>
        ),
      },
      {
        key: "actions",
        header: "Actions",
        align: "right",
        render: (row) => {
          const nextStatus: WorkspaceStatus =
            row.status === "Active" ? "Suspended" : "Active";
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Link href={`/platform/subscriptions?company=${encodeURIComponent(row.id)}`}>
                <Button variant="outline" size="xs" leftIcon={<Eye className="h-3 w-3" />}>
                  View
                </Button>
              </Link>
              <ActionButton
                intent={nextStatus === "Suspended" ? "reject" : "approve"}
                size="xs"
                onClick={() => {
                  const next = setPlatformWorkspaceStatus(row.id, nextStatus);
                  setWorkspaces(next);
                  showToast({
                    type: nextStatus === "Suspended" ? "warning" : "success",
                    title: `${row.name} ${nextStatus.toLowerCase()}`,
                    message:
                      nextStatus === "Suspended"
                        ? "Company workspace suspended. Insurer staff cannot operate until reactivated."
                        : "Company workspace reactivated.",
                  });
                }}
              >
                {nextStatus === "Suspended" ? "Suspend" : "Reactivate"}
              </ActionButton>
            </div>
          );
        },
      },
    ],
    [showToast]
  );

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Companies" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Company Workspaces"
            description="Manage approved insurance company workspaces. Suspend or reactivate access without opening policy, claim, or customer records."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <Building2 className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Companies
              </span>
            }
          />

          <DataTable
            data={workspaces}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No company workspaces"
            emptyDescription="Approved insurers appear here after onboarding."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
