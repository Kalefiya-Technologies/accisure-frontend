"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  POLICE_INVESTIGATION_STATUSES,
  listPoliceInvestigations,
  presentPoliceInvestigation,
  type PoliceInvestigation,
} from "@/app/police/police-core";
import {
  EMPTY_POLICE,
  readPolice,
  subscribePolice,
  syncPoliceFromServer,
} from "@/app/police/police-store";

const PAGE_SIZE = 8;

export default function PoliceInvestigationsPage() {
  const router = useRouter();
  const { currentUser, effectivePermissions, isHydrated } = useAuth();
  const policeState = useSyncExternalStore(
    subscribePolice,
    readPolice,
    () => EMPTY_POLICE
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    void syncPoliceFromServer();
  }, []);

  const actor = useMemo(
    () =>
      currentUser
        ? {
            accountId: currentUser.id,
            name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
            permissions: effectivePermissions,
          }
        : null,
    [currentUser, effectivePermissions]
  );

  const rows = useMemo(() => {
    if (!actor) return [];
    return listPoliceInvestigations(policeState, actor).flatMap((record) => {
      const presented = presentPoliceInvestigation(record, actor);
      return presented ? [presented] : [];
    });
  }, [actor, policeState]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "All" && row.status !== status) return false;
      if (!needle) return true;
      return [
        row.referenceNumber,
        row.accidentReference,
        row.location,
        row.summary,
        row.assignedOfficerName ?? "",
        row.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [query, rows, status]);

  const currentPage = Math.max(
    1,
    Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))
  );
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const columns: DataTableColumn<PoliceInvestigation>[] = [
    {
      key: "referenceNumber",
      header: "Reference",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {row.referenceNumber}
        </span>
      ),
    },
    {
      key: "accidentReference",
      header: "Accident",
      render: (row) => (
        <span className="font-mono text-xs text-midnight">
          {row.accidentReference}
        </span>
      ),
    },
    {
      key: "location",
      header: "Location",
      render: (row) => (
        <span className="text-sm text-midnight">{row.location || "—"}</span>
      ),
    },
    {
      key: "assignedOfficerName",
      header: "Officer",
      render: (row) => (
        <span className="text-sm text-midnight">
          {row.assignedOfficerName || "Unassigned"}
        </span>
      ),
    },
    {
      key: "updatedAt",
      header: "Updated",
      render: (row) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(row.updatedAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div
          className="flex items-center justify-end"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(`/police/${row.id}`)}
          />
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="police:view">
      <AppShell breadcrumbs={[{ label: "Police Investigations" }]}>
        {!isHydrated ? (
          <PageLoader label="Loading investigations..." />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title="Police investigations"
              description="Traffic Police cases opened from accident referrals. Findings stay hidden from insurers unless an officer permits them."
              badge={
                <StatusBadge
                  status={`${filtered.length} records`}
                  tone="neutral"
                  showIcon={false}
                />
              }
            />

            <section
              aria-label="Investigation filters"
              className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end"
            >
              <div className="md:col-span-6">
                <label className="mb-1.5 block text-sm font-medium text-midnight">
                  Search investigations
                </label>
                <SearchInput
                  value={query}
                  onChange={(value) => {
                    setQuery(value);
                    setPage(1);
                  }}
                  placeholder="Reference, accident, location, officer..."
                />
              </div>
              <SelectDropdown
                className="md:col-span-4"
                label="Status"
                value={status}
                options={[
                  { value: "All", label: "All statuses" },
                  ...POLICE_INVESTIGATION_STATUSES.map((value) => ({
                    value,
                    label: value,
                  })),
                ]}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              />
              <div className="md:col-span-2 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatus("All");
                    setPage(1);
                  }}
                >
                  Reset filters
                </Button>
              </div>
            </section>

            <DataTable
              data={pageRows}
              columns={columns}
              keyExtractor={(row) => row.id}
              onRowClick={(row) => router.push(`/police/${row.id}`)}
              emptyTitle="No police investigations"
              emptyDescription="Cases appear here after an insurance officer refers an accident to Traffic Police."
            />

            <Pagination
              currentPage={currentPage}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}
