"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ActionButton,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  POLICE_INVESTIGATION_STATUSES,
  listPoliceInvestigations,
  presentPoliceInvestigation,
  type PoliceInvestigation,
  type PoliceInvestigationSource,
} from "@/app/police/police-core";
import {
  EMPTY_POLICE,
  readPolice,
  subscribePolice,
  syncPoliceFromServer,
} from "@/app/police/police-store";
import { PoliceGuard } from "@/app/police/_components/PoliceGuard";

const PAGE_SIZE = 8;

const SOURCE_LABEL: Record<PoliceInvestigationSource, string> = {
  INSURER_REFERRAL: "Insurer referral",
  DIRECT_ROADSIDE: "Direct roadside",
  GUEST_REPORT: "Guest report",
};

export default function AccidentInvestigatorDashboardPage() {
  const router = useRouter();
  const { currentUser, effectivePermissions, isHydrated } = useAuth();
  const policeState = useSyncExternalStore(
    subscribePolice,
    readPolice,
    () => EMPTY_POLICE
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [scope, setScope] = useState<"mine" | "all">("mine");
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

  const allRows = useMemo(() => {
    if (!actor) return [];
    return listPoliceInvestigations(policeState, actor).flatMap((record) => {
      const presented = presentPoliceInvestigation(record, actor);
      return presented ? [presented] : [];
    });
  }, [actor, policeState]);

  const myAssigned = useMemo(
    () =>
      currentUser
        ? allRows.filter((row) => row.assignedOfficerAccountId === currentUser.id)
        : [],
    [allRows, currentUser]
  );

  const activeRows = scope === "mine" ? myAssigned : allRows;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return activeRows.filter((row) => {
      if (status !== "All" && row.status !== status) return false;
      if (!needle) return true;
      return [
        row.referenceNumber,
        row.accidentReference,
        row.location,
        row.summary,
        ...(row.plateNumbers ?? []),
        row.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [activeRows, query, status]);

  const currentPage = Math.max(
    1,
    Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))
  );
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const inProgressCount = myAssigned.filter(
    (r) =>
      r.status === "Assigned" ||
      r.status === "Investigation In Progress" ||
      r.status === "Additional Information Required"
  ).length;
  const completedCount = myAssigned.filter(
    (r) =>
      r.status === "Investigation Completed" ||
      r.status === "Report Recorded" ||
      r.status === "Closed"
  ).length;

  const columns: DataTableColumn<PoliceInvestigation>[] = [
    {
      key: "referenceNumber",
      header: "Reference",
      render: (row) => (
        <div>
          <span className="font-semibold text-midnight">{row.referenceNumber}</span>
          <p className="text-xs text-navy/60">
            {SOURCE_LABEL[row.source ?? "INSURER_REFERRAL"]}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Location & Plates",
      render: (row) => (
        <div>
          <p className="text-sm text-midnight">{row.location || "—"}</p>
          {row.plateNumbers?.length ? (
            <p className="text-xs text-navy/60">{row.plateNumbers.join(", ")}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "updatedAt",
      header: "Updated",
      render: (row) => formatDisplayDate(row.updatedAt),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <ActionButton
          intent="view"
          size="xs"
          onClick={() => router.push(`/police/${row.id}`)}
        />
      ),
    },
  ];

  return (
    <PoliceGuard
      requiredPermission="police:investigate"
      breadcrumbs={[
        { label: "Traffic Police", href: "/police" },
        { label: "Accident Investigator Dashboard" },
      ]}
    >
      <div className="space-y-5">
        <PageHeader
          title="Accident Investigator Dashboard"
          description="Review your assigned investigations, upload evidence photographs, record witness statements, and issue official police reports."
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className={`${panel} p-4`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-navy/60">
              Assigned to Me
            </p>
            <p className="mt-1 text-2xl font-bold text-midnight">
              {myAssigned.length}
            </p>
          </div>
          <div className={`${panel} p-4`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-navy/60">
              Active / In Progress
            </p>
            <p className="mt-1 text-2xl font-bold text-primary">
              {inProgressCount}
            </p>
          </div>
          <div className={`${panel} p-4`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-navy/60">
              Completed / Reported
            </p>
            <p className="mt-1 text-2xl font-bold text-success">
              {completedCount}
            </p>
          </div>
        </div>

        <div className={`${panel} flex flex-wrap items-end gap-3 p-4`}>
          <div className="min-w-[220px] flex-1">
            <SearchInput
              value={query}
              onChange={(val) => {
                setQuery(val);
                setPage(1);
              }}
              placeholder="Search reference, location, plate..."
            />
          </div>
          <SelectDropdown
            label="Scope"
            value={scope}
            options={[
              { value: "mine", label: `My Assigned (${myAssigned.length})` },
              { value: "all", label: `All Station Cases (${allRows.length})` },
            ]}
            onChange={(e) => {
              setScope(e.target.value as "mine" | "all");
              setPage(1);
            }}
          />
          <SelectDropdown
            label="Status"
            value={status}
            options={[
              { value: "All", label: "All statuses" },
              ...POLICE_INVESTIGATION_STATUSES.map((s) => ({
                value: s,
                label: s,
              })),
            ]}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {!isHydrated ? (
          <PageLoader label="Loading investigator workspace..." />
        ) : (
          <div className={`${panel} overflow-hidden`}>
            <DataTable
              columns={columns}
              data={pageRows}
              keyExtractor={(row) => row.id}
              onRowClick={(row) => router.push(`/police/${row.id}`)}
              emptyTitle="No investigations"
              emptyDescription={
                scope === "mine"
                  ? "No investigations are currently assigned to you."
                  : "No investigations found for this station."
              }
            />
            {filtered.length > PAGE_SIZE ? (
              <div className="border-t border-navy/10 p-3">
                <Pagination
                  currentPage={currentPage}
                  totalItems={filtered.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </div>
            ) : null}
          </div>
        )}
      </div>
    </PoliceGuard>
  );
}
