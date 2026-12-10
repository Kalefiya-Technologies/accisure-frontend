"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import {
  buildVehicleListRows,
  customerVehicleEditHref,
  filterVehicleListRows,
  sortVehicleListRows,
  vehicleDetailHref,
  vehicleMakeModel,
  type VehicleListRow,
  type VehicleListSortDirection,
} from "./vehicle-list-core";

const VERIFICATION_OPTIONS = [
  { value: "All", label: "All verification statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Verified", label: "Verified" },
  { value: "Rejected", label: "Rejected" },
];

const STATUS_OPTIONS = [
  { value: "All", label: "All vehicle statuses" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Disposed", label: "Disposed" },
];

const PAGE_SIZE = 8;

/** Hide on tablet; identifier + actions stay visible. */
const TABLET_HIDE = "hidden lg:table-cell";

export default function VehiclesPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState, isHydrated } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const [query, setQuery] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("All");
  const [vehicleStatus, setVehicleStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] =
    useState<VehicleListSortDirection>("asc");

  const rows = useMemo(() => buildVehicleListRows(state), [state]);
  const filteredRows = useMemo(
    () =>
      filterVehicleListRows(rows, {
        query,
        verificationStatus,
        vehicleStatus,
      }),
    [rows, query, verificationStatus, vehicleStatus]
  );

  const canEdit = hasPermission("vehicle:edit");

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<VehicleListRow>[] = [
    {
      key: "id",
      header: "Vehicle ID",
      sortable: true,
      sortValue: ({ vehicle }) => vehicle.id,
      render: ({ vehicle }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {vehicle.id}
        </span>
      ),
    },
    {
      key: "registration",
      header: "Registration",
      sortable: true,
      sortValue: ({ vehicle }) => vehicle.registrationNumber,
      render: ({ vehicle }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {vehicle.registrationNumber}
        </span>
      ),
    },
    {
      key: "makeModel",
      header: "Make / Model",
      sortable: true,
      className: TABLET_HIDE,
      sortValue: ({ vehicle }) => vehicleMakeModel(vehicle),
      render: ({ vehicle }) => (
        <span className="text-sm text-navy">{vehicleMakeModel(vehicle)}</span>
      ),
    },
    {
      key: "owner",
      header: "Owner",
      sortable: true,
      className: TABLET_HIDE,
      sortValue: ({ ownerName }) => ownerName,
      render: ({ ownerName, vehicle }) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            href={`/customers/${vehicle.customerId}`}
            className="font-semibold text-navy hover:text-primary"
          >
            {ownerName}
          </Link>
          <p className="font-mono text-xs text-navy/60">{vehicle.customerId}</p>
        </div>
      ),
    },
    {
      key: "verification",
      header: "Verification",
      sortable: true,
      className: TABLET_HIDE,
      sortValue: ({ vehicle }) => vehicle.verificationStatus,
      render: ({ vehicle }) => (
        <StatusBadge status={vehicle.verificationStatus} />
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      className: TABLET_HIDE,
      sortValue: ({ vehicle }) => vehicle.status,
      render: ({ vehicle }) => (
        <StatusBadge status={vehicle.status} showDot />
      ),
    },
    {
      key: "policies",
      header: "Policies",
      align: "right",
      sortable: true,
      className: TABLET_HIDE,
      sortValue: ({ policyCount }) => policyCount,
      render: ({ policyCount }) => (
        <span className="font-mono text-xs text-navy">{policyCount}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ vehicle }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(vehicleDetailHref(vehicle.id))}
          />
          {canEdit && (
            <ActionButton
              intent="edit"
              size="xs"
              onClick={() =>
                router.push(
                  customerVehicleEditHref(vehicle.customerId, vehicle.id)
                )
              }
            />
          )}
        </div>
      ),
    },
  ];

  const selectedSortColumn = columns.find((column) => column.key === sortKey);
  const sortedRows = sortVehicleListRows(
    filteredRows,
    selectedSortColumn?.sortValue,
    sortDirection
  );
  const pagedRows = sortedRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  return (
    <RoleGuard requiredPermission="vehicle:view">
      <AppShell breadcrumbs={[{ label: "Vehicles" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Vehicles"
            description="Browse ownership records across customers. Register and transfer vehicles from a customer profile."
            badge={
              <StatusBadge
                status={`${filteredRows.length} records`}
                tone="neutral"
                showIcon={false}
              />
            }
          />

          <section
            aria-label="Vehicle filters"
            className={`grid gap-3 ${panel} p-4 md:grid-cols-12 md:items-end`}
          >
            <div className="md:col-span-6">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search vehicles
              </label>
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  resetPage();
                }}
                placeholder="Plate, VIN, make, owner, ID..."
              />
            </div>
            <SelectDropdown
              className="md:col-span-3"
              label="Verification"
              value={verificationStatus}
              options={VERIFICATION_OPTIONS}
              onChange={(event) => {
                setVerificationStatus(event.target.value);
                resetPage();
              }}
            />
            <SelectDropdown
              className="md:col-span-3"
              label="Vehicle status"
              value={vehicleStatus}
              options={STATUS_OPTIONS}
              onChange={(event) => {
                setVehicleStatus(event.target.value);
                resetPage();
              }}
            />
            <div className="md:col-span-12 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setVerificationStatus("All");
                  setVehicleStatus("All");
                  resetPage();
                }}
              >
                Reset filters
              </Button>
            </div>
          </section>

          <DataTable
            data={pagedRows}
            columns={columns}
            keyExtractor={({ vehicle }) => vehicle.id}
            sortKey={sortKey}
            sortDirection={sortDirection}
            manualSorting
            onSortChange={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
              resetPage();
            }}
            loading={!isHydrated}
            onRowClick={({ vehicle }) =>
              router.push(vehicleDetailHref(vehicle.id))
            }
            emptyTitle="No vehicles match your filters"
            emptyDescription="Adjust the search text or filter selections."
          />

          <Pagination
            currentPage={page}
            totalItems={filteredRows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
