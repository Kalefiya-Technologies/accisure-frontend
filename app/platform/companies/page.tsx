"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  PageLoader,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import {
  replacePlatformWorkspaces,
  searchPlatformWorkspaces,
  setPlatformWorkspaceStatus,
  type PlatformCompanyWorkspace,
  type WorkspaceHealth,
  type WorkspaceStatus,
} from "@/app/lib/platform-workspace";
import { usePlatformWorkspaces } from "@/app/lib/use-platform-workspaces";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { nestListCompanies, nestSetCompanyStatus, tenantErrorMessage } from "@/app/lib/tenants-api";

const HEALTH_OPTIONS = [
  { value: "all", label: "All workspace health" },
  { value: "Active", label: "Active" },
  { value: "Invitation Pending", label: "Invitation Pending" },
  { value: "Activation Incomplete", label: "Activation Incomplete" },
  { value: "Suspended", label: "Suspended" },
];

function CompaniesContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const workspaces = usePlatformWorkspaces();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [healthFilter, setHealthFilter] = useState(
    () => searchParams.get("health") ?? "all"
  );

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
    setHealthFilter(searchParams.get("health") ?? "all");
  }, [searchParams]);

  const filtered = useMemo(() => {
    const searched = searchPlatformWorkspaces(workspaces, query);
    if (healthFilter === "all") return searched;
    return searched.filter((row) => row.health === (healthFilter as WorkspaceHealth));
  }, [healthFilter, query, workspaces]);

  const columns: DataTableColumn<PlatformCompanyWorkspace>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Company",
        sortable: true,
        sortValue: (row) => row.name,
        render: (row) => (
          <div>
            <Link
              href={`/platform/companies/${encodeURIComponent(row.id)}`}
              className="font-semibold text-navy hover:underline"
            >
              {row.name}
            </Link>
            <p className="font-mono text-[11px] text-navy/55">{row.id}</p>
          </div>
        ),
      },
      {
        key: "health",
        header: "Workspace Health",
        render: (row) => <StatusBadge status={row.health} showDot />,
      },
      {
        key: "subscriptionStatus",
        header: "Subscription",
        render: (row) => <StatusBadge status={row.subscriptionStatus} showDot />,
      },
      {
        key: "administratorStatus",
        header: "Company Administrator",
        render: (row) => <StatusBadge status={row.administratorStatus} showDot />,
      },
      {
        key: "employeeCount",
        header: "Employees",
        render: (row) => <span className="text-sm text-navy/75">{row.employeeCount}</span>,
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
              <Link href={`/platform/companies/${encodeURIComponent(row.id)}`}>
                <Button variant="outline" size="xs" leftIcon={<Eye className="h-3 w-3" />}>
                  View
                </Button>
              </Link>
              <ActionButton
                intent={nextStatus === "Suspended" ? "reject" : "approve"}
                size="xs"
                onClick={() => {
                  void (async () => {
                    try {
                      if (isBackendAuthConfigured()) {
                        await nestSetCompanyStatus(
                          row.id,
                          nextStatus === "Suspended" ? "SUSPENDED" : "ACTIVE"
                        );
                        replacePlatformWorkspaces(await nestListCompanies());
                      } else {
                        setPlatformWorkspaceStatus(row.id, nextStatus);
                      }
                      showToast({
                        type: nextStatus === "Suspended" ? "warning" : "success",
                        title: `${row.name} ${nextStatus.toLowerCase()}`,
                        message:
                          nextStatus === "Suspended"
                            ? "Company workspace suspended. Insurer staff cannot operate until reactivated."
                            : "Company workspace reactivated.",
                      });
                    } catch (error) {
                      showToast({
                        type: "error",
                        title: "Unable to update company",
                        message: tenantErrorMessage(error, "Company status was not changed."),
                      });
                    }
                  })();
                }}
              >
                {nextStatus === "Suspended" ? "Suspend" : "Reactivate"}
              </ActionButton>
            </div>
          );
        },
      },
    ],
    [showToast],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Insurance Companies"
        description="Manage company workspaces. View details, suspend or reactivate access. Policies, claims and customers stay inside each company."
      />

      <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <label className="mb-1.5 block text-xs font-semibold text-navy">
            Search Companies
          </label>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search company name, id, health or subscription..."
          />
        </div>
        <div className="md:col-span-4">
          <SelectDropdown
            label="Workspace Health"
            value={healthFilter}
            onChange={(event) => setHealthFilter(event.target.value)}
            options={HEALTH_OPTIONS}
          />
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="No company workspaces match"
        emptyDescription="Try a different search, or wait until an insurer application is approved."
      />
    </div>
  );
}

export default function PlatformCompaniesPage() {
  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Insurance Companies" }]}>
        <Suspense fallback={<PageLoader label="Loading companies…" />}>
          <CompaniesContent />
        </Suspense>
      </AppShell>
    </RoleGuard>
  );
}
