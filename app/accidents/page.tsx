"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ACCIDENT_STATUS_OPTIONS,
  accidentDetailHref,
  accidentRegisterHref,
  buildAccidentListRows,
  clampAccidentListPage,
  filterAccidentListRows,
  sortAccidentListRows,
  type AccidentListRow,
  type AccidentListSortDirection,
} from "@/app/accidents/accident-list-core";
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
import { EMPTY_AUTHORITY, readAuthority, subscribeAuthority } from "@/app/authority/authority-store";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { accidentAllowedForPortal, isBasicPortalRole } from "@/app/lib/record-access";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";
import { EMPTY_POLICE, readPolice, subscribePolice } from "@/app/police/police-store";

const PAGE_SIZE = 8;
const linkClass = "font-semibold text-primary hover:underline";

export default function AccidentsPage() {
  const router = useRouter();
  const { currentUser, hasPermission } = useAuth();
  const { state, isHydrated } = useInsuranceOps();
  const insurerScope = useStaffInsurerScope();
  const policeState = useSyncExternalStore(
    subscribePolice,
    readPolice,
    () => EMPTY_POLICE
  );
  const authorityState = useSyncExternalStore(
    subscribeAuthority,
    readAuthority,
    () => EMPTY_AUTHORITY
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>("date");
  const [sortDirection, setSortDirection] =
    useState<AccidentListSortDirection>("desc");

  const rows = useMemo(() => {
    const built = buildAccidentListRows(state, insurerScope);
    return built.filter((row) =>
      accidentAllowedForPortal({
        roles: currentUser?.roles,
        accidentId: row.accident.id,
        policeAccidentIds: policeState.investigations.map(
          (entry) => entry.accidentId
        ),
        authorityAccidentIds: authorityState.referrals.map(
          (entry) => entry.accidentId
        ),
      })
    );
  }, [
    authorityState.referrals,
    currentUser?.roles,
    insurerScope,
    policeState.investigations,
    state,
  ]);
  const filteredRows = useMemo(
    () => filterAccidentListRows(rows, { query, status }),
    [rows, query, status]
  );
  const sortedRows = useMemo(
    () => sortAccidentListRows(filteredRows, sortKey, sortDirection),
    [filteredRows, sortKey, sortDirection]
  );
  const currentPage = clampAccidentListPage(page, sortedRows.length, PAGE_SIZE);
  const pageRows = sortedRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<AccidentListRow>[] = [
    {
      key: "referenceNumber",
      header: "Reference",
      sortable: true,
      sortValue: ({ accident }) => accident.referenceNumber,
      render: ({ accident }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {accident.referenceNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Reporter",
      sortable: true,
      sortValue: ({ customerName }) => customerName,
      render: ({ accident, customerName }) => (
        <div onClick={(event) => event.stopPropagation()}>
          {accident.reportingCustomerVisible ? (
            <Link
              href={`/customers/${accident.reportingCustomerId}`}
              className={linkClass}
            >
              {customerName}
            </Link>
          ) : (
            <span className="text-sm text-midnight">{customerName}</span>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: "Accident date",
      sortable: true,
      sortValue: ({ accident }) => accident.accidentDate,
      render: ({ accident }) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(accident.accidentDate)} {accident.accidentTime}
        </span>
      ),
    },
    {
      key: "location",
      header: "Location",
      render: ({ accident }) => (
        <span className="text-sm text-midnight">{accident.location}</span>
      ),
    },
    {
      key: "vehicle",
      header: "Primary plate",
      render: ({ primaryPlate, vehicleCount }) => (
        <div>
          <p className="font-mono text-sm text-midnight">{primaryPlate}</p>
          <p className="text-xs text-navy/60">{vehicleCount} vehicle(s)</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: ({ accident }) => accident.status,
      render: ({ accident }) => (
        <StatusBadge status={accident.status} showDot />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ accident }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(accidentDetailHref(accident.id))}
          />
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="accident:view">
      <AppShell breadcrumbs={[{ label: "Accident Reports" }]}>
        {!isHydrated ? (
          <PageLoader label="Loading accidents..." />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title="Accident reports"
              description="Operational accident records are separate from insurance claims."
              badge={
                <StatusBadge
                  status={`${filteredRows.length} records`}
                  tone="neutral"
                  showIcon={false}
                />
              }
              actions={
                <div className="flex flex-wrap gap-2">
                  {hasPermission("accident-category:manage") ? (
                    <Button
                      variant="outline"
                      onClick={() => router.push("/accidents/categories")}
                    >
                      Categories
                    </Button>
                  ) : null}
                  {hasPermission("accident:create") &&
                  !isBasicPortalRole(currentUser?.roles) ? (
                    <Button
                      variant="primary"
                      onClick={() => router.push(accidentRegisterHref())}
                    >
                      Register accident
                    </Button>
                  ) : null}
                </div>
              }
            />

            <section
              aria-label="Accident filters"
              className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end"
            >
              <div className="md:col-span-6">
                <label className="mb-1.5 block text-sm font-medium text-midnight">
                  Search accidents
                </label>
                <SearchInput
                  value={query}
                  onChange={(value) => {
                    setQuery(value);
                    resetPage();
                  }}
                  placeholder="Reference, location, plate, reporter..."
                />
              </div>
              <SelectDropdown
                className="md:col-span-4"
                label="Status"
                value={status}
                options={ACCIDENT_STATUS_OPTIONS}
                onChange={(event) => {
                  setStatus(event.target.value);
                  resetPage();
                }}
              />
              <div className="md:col-span-2 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatus("All");
                    resetPage();
                  }}
                >
                  Reset filters
                </Button>
              </div>
            </section>

            <DataTable
              data={pageRows}
              columns={columns}
              keyExtractor={({ accident }) => accident.id}
              sortKey={sortKey}
              sortDirection={sortDirection}
              manualSorting
              onSortChange={(key, direction) => {
                setSortKey(key);
                setSortDirection(direction);
                resetPage();
              }}
              onRowClick={({ accident }) =>
                router.push(accidentDetailHref(accident.id))
              }
              emptyTitle="No accident reports"
              emptyDescription={
                isBasicPortalRole(currentUser?.roles)
                  ? "Only accidents referred to Traffic Police appear here."
                  : "Accident records created by staff will appear here."
              }
            />

            <Pagination
              currentPage={currentPage}
              totalItems={sortedRows.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}
