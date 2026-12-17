"use client";

import { Suspense, useMemo, useState } from "react";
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
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import { vehicleDetailHref } from "@/app/vehicles/vehicle-list-core";
import {
  buildPolicyListRows,
  canEditPolicyStatus,
  coverageBadgeLabel,
  filterPolicyListRows,
  formatMoney,
  policyDetailHref,
  policyEditHref,
  sortPolicyListRows,
  type PolicyListRow,
  type PolicyListSortDirection,
} from "./policy-list-core";

const STATUS_OPTIONS = [
  { value: "All", label: "All statuses" },
  { value: "Draft", label: "Draft" },
  { value: "Pending", label: "Pending" },
  { value: "Active", label: "Active" },
  { value: "Expired", label: "Expired" },
  { value: "Cancelled", label: "Cancelled" },
];

const PRODUCT_OPTIONS = [
  { value: "All", label: "All products" },
  { value: "Comprehensive", label: "Comprehensive" },
  { value: "Third-party", label: "Third-party" },
];

const PAGE_SIZE = 8;

function PoliciesPageContent() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState, isHydrated } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const today = useTodayDateOnly();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [productType, setProductType] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] =
    useState<PolicyListSortDirection>("asc");

  const rows = useMemo(() => buildPolicyListRows(state, today), [state, today]);
  const filteredRows = useMemo(
    () =>
      filterPolicyListRows(rows, {
        query,
        status,
        productType,
      }),
    [rows, query, status, productType]
  );

  const canEdit = hasPermission("policy:edit");

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<PolicyListRow>[] = [
    {
      key: "policyNumber",
      header: "Policy number",
      sortable: true,
      sortValue: ({ policy }) => policy.policyNumber,
      render: ({ policy }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {policy.policyNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      sortable: true,
      sortValue: ({ customerName }) => customerName,
      render: ({ customerName, policy }) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            href={`/customers/${policy.customerId}`}
            className="font-semibold text-midnight hover:text-primary"
          >
            {customerName}
          </Link>
          <p className="font-mono text-xs text-navy/65">{policy.customerId}</p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      sortable: true,
      sortValue: ({ registrationNumber }) => registrationNumber,
      render: ({ registrationNumber, policy }) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            href={vehicleDetailHref(policy.vehicleId)}
            className="font-mono text-sm font-semibold text-midnight hover:text-primary"
          >
            {registrationNumber}
          </Link>
        </div>
      ),
    },
    {
      key: "productType",
      header: "Product",
      sortable: true,
      sortValue: ({ policy }) => policy.productType,
      render: ({ policy }) => (
        <span className="text-sm text-midnight">{policy.productType}</span>
      ),
    },
    {
      key: "term",
      header: "Start / End",
      sortable: true,
      sortValue: ({ policy }) => policy.startDate,
      render: ({ policy }) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(policy.startDate)} –{" "}
          {formatDisplayDate(policy.endDate)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: ({ displayStatus }) => displayStatus,
      render: ({ displayStatus }) => (
        <StatusBadge status={displayStatus} showDot />
      ),
    },
    {
      key: "coverage",
      header: "Coverage (effective)",
      sortable: true,
      sortValue: ({ isEffective }) => (isEffective ? 1 : 0),
      render: ({ isEffective }) => (
        <StatusBadge
          status={coverageBadgeLabel(isEffective)}
          tone={isEffective ? "success" : "neutral"}
          showIcon={false}
        />
      ),
    },
    {
      key: "sumInsured",
      header: "Sum insured",
      align: "right",
      sortable: true,
      sortValue: ({ policy }) => policy.sumInsured,
      render: ({ policy }) => (
        <span className="font-mono text-sm text-midnight">
          {formatMoney(policy.sumInsured)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ policy, displayStatus }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(policyDetailHref(policy.id))}
          />
          {canEdit && canEditPolicyStatus(displayStatus) && (
            <ActionButton
              intent="edit"
              size="xs"
              onClick={() => router.push(policyEditHref(policy.id))}
            />
          )}
        </div>
      ),
    },
  ];

  const selectedSortColumn = columns.find((column) => column.key === sortKey);
  const sortedRows = sortPolicyListRows(
    filteredRows,
    selectedSortColumn?.sortValue,
    sortDirection
  );
  const pagedRows = sortedRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  return (
    <RoleGuard requiredPermission="policy:view">
      <AppShell breadcrumbs={[{ label: "Policies" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Policies"
            description="Browse policies across customers. Create and most edits start from a customer Policies tab."
            badge={
              <StatusBadge
                status={`${filteredRows.length} records`}
                tone="neutral"
                showIcon={false}
              />
            }
          />

          <section
            aria-label="Policy filters"
            className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-6">
              <label className="mb-1.5 block text-sm font-medium text-midnight">
                Search policies
              </label>
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  resetPage();
                }}
                placeholder="Policy number, customer, plate, ID..."
              />
            </div>
            <SelectDropdown
              className="md:col-span-3"
              label="Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={(event) => {
                setStatus(event.target.value);
                resetPage();
              }}
            />
            <SelectDropdown
              className="md:col-span-3"
              label="Product"
              value={productType}
              options={PRODUCT_OPTIONS}
              onChange={(event) => {
                setProductType(event.target.value);
                resetPage();
              }}
            />
            <div className="md:col-span-12 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatus("All");
                  setProductType("All");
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
            keyExtractor={({ policy }) => policy.id}
            sortKey={sortKey}
            sortDirection={sortDirection}
            manualSorting
            onSortChange={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
              resetPage();
            }}
            loading={!isHydrated}
            onRowClick={({ policy }) =>
              router.push(policyDetailHref(policy.id))
            }
            emptyTitle="No policies match your filters"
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

export default function PoliciesPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading policies..." />}>
      <PoliciesPageContent />
    </Suspense>
  );
}
