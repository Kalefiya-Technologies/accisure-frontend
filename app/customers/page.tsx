"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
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
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import {
  buildCustomerListRows,
  customerVerificationHref,
  CustomerListRow,
  CustomerListSortDirection,
  filterCustomerListRows,
  sortCustomerListRows,
} from "./customer-list-core";

const ALL_OPTION = [{ value: "All", label: "All" }];
const VERIFICATION_OPTIONS = [
  { value: "All", label: "All verification statuses" },
  { value: "Unverified", label: "Unverified" },
  { value: "Pending review", label: "Pending review" },
  { value: "Verified", label: "Verified" },
  { value: "Rejected", label: "Rejected" },
  { value: "More info requested", label: "More info requested" },
];
const ACCOUNT_OPTIONS = [
  { value: "All", label: "All account statuses" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Suspended", label: "Suspended" },
];
const PAGE_SIZE = 8;

export default function CustomersPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState, isHydrated } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const [query, setQuery] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("All");
  const [accountStatus, setAccountStatus] = useState("All");
  const [region, setRegion] = useState("All");
  const [city, setCity] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] =
    useState<CustomerListSortDirection>("asc");

  const rows = useMemo(() => buildCustomerListRows(state), [state]);
  const filteredRows = useMemo(
    () =>
      filterCustomerListRows(rows, {
        query,
        verificationStatus,
        accountStatus,
        region,
        city,
      }),
    [rows, query, verificationStatus, accountStatus, region, city]
  );
  const regionOptions = useMemo(
    () => [
      ...ALL_OPTION.map((option) => ({
        ...option,
        label: "All regions",
      })),
      ...Array.from(new Set(state.customers.map((customer) => customer.region)))
        .sort()
        .map((value) => ({ value, label: value })),
    ],
    [state.customers]
  );
  const cityOptions = useMemo(
    () => [
      ...ALL_OPTION.map((option) => ({ ...option, label: "All cities" })),
      ...Array.from(new Set(state.customers.map((customer) => customer.city)))
        .sort()
        .map((value) => ({ value, label: value })),
    ],
    [state.customers]
  );

  const canCreate = hasPermission("customer:create");
  const canEdit = hasPermission("customer:edit");
  const canVerify = hasPermission("customer:verify");

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<CustomerListRow>[] = [
    {
      key: "id",
      header: "Customer ID",
      sortable: true,
      sortValue: ({ customer }) => customer.id,
      render: ({ customer }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {customer.id}
        </span>
      ),
    },
    {
      key: "name",
      header: "Customer name",
      sortable: true,
      sortValue: ({ customer }) =>
        `${customer.firstName} ${customer.middleName ?? ""} ${customer.lastName}`,
      render: ({ customer }) => (
        <span className="font-semibold text-midnight">
          {customer.firstName}{" "}
          {customer.middleName ? `${customer.middleName} ` : ""}
          {customer.lastName}
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      sortable: true,
      sortValue: ({ customer }) => customer.phone,
      render: ({ customer }) => (
        <span className="whitespace-nowrap text-sm text-navy/80">
          {customer.phone}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      sortable: true,
      sortValue: ({ customer }) => customer.email,
      render: ({ customer }) => (
        <span className="text-sm text-navy/80">{customer.email}</span>
      ),
    },
    {
      key: "verification",
      header: "Verification",
      sortable: true,
      sortValue: ({ customer }) => customer.verificationStatus,
      render: ({ customer }) => (
        <StatusBadge status={customer.verificationStatus} />
      ),
    },
    {
      key: "vehicles",
      header: "Vehicles",
      align: "right",
      sortable: true,
      sortValue: ({ counts }) => counts.vehicles,
      render: ({ counts }) => (
        <span className="font-mono text-xs font-semibold text-navy">
          {counts.vehicles}
        </span>
      ),
    },
    {
      key: "policies",
      header: "Policies",
      align: "right",
      sortable: true,
      sortValue: ({ counts }) => counts.policies,
      render: ({ counts }) => (
        <span className="font-mono text-xs font-semibold text-navy">
          {counts.policies}
        </span>
      ),
    },
    {
      key: "claims",
      header: "Claims",
      align: "right",
      sortable: true,
      sortValue: ({ counts }) => counts.claims,
      render: ({ counts }) => (
        <span className="font-mono text-xs font-semibold text-navy">
          {counts.claims}
        </span>
      ),
    },
    {
      key: "accountStatus",
      header: "Account status",
      sortable: true,
      sortValue: ({ customer }) => customer.accountStatus,
      render: ({ customer }) => (
        <StatusBadge status={customer.accountStatus} showDot />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ customer }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(`/customers/${customer.id}`)}
          />
          {canEdit && (
            <ActionButton
              intent="edit"
              size="xs"
              onClick={() => router.push(`/customers/${customer.id}/edit`)}
            />
          )}
          {canVerify && (
            <ActionButton
              intent="approve"
              size="xs"
              onClick={() =>
                router.push(customerVerificationHref(customer.id))
              }
            >
              Verify
            </ActionButton>
          )}
        </div>
      ),
    },
  ];
  const selectedSortColumn = columns.find((column) => column.key === sortKey);
  const sortedRows = sortCustomerListRows(
    filteredRows,
    selectedSortColumn?.sortValue,
    sortDirection
  );
  const pagedRows = sortedRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  return (
    <RoleGuard requiredPermission="customer:view">
      <AppShell breadcrumbs={[{ label: "Customers" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Customers"
            description="Search customer records and review their current operational status."
            badge={
              <StatusBadge
                status={`${filteredRows.length} records`}
                tone="neutral"
                showIcon={false}
              />
            }
            actions={
              canCreate ? (
                <Button
                  variant="primary"
                  leftIcon={<UserPlus className="h-4 w-4" />}
                  onClick={() => router.push("/customers/new")}
                >
                  Register Customer
                </Button>
              ) : null
            }
          />

          <section
            aria-label="Customer filters"
            className="grid gap-3 rounded-lg border border-border bg-card p-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search customers
              </label>
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  resetPage();
                }}
                placeholder="Name, phone, email, ID..."
              />
            </div>
            <SelectDropdown
              className="md:col-span-2"
              label="Verification"
              value={verificationStatus}
              options={VERIFICATION_OPTIONS}
              onChange={(event) => {
                setVerificationStatus(event.target.value);
                resetPage();
              }}
            />
            <SelectDropdown
              className="md:col-span-2"
              label="Account status"
              value={accountStatus}
              options={ACCOUNT_OPTIONS}
              onChange={(event) => {
                setAccountStatus(event.target.value);
                resetPage();
              }}
            />
            <SelectDropdown
              className="md:col-span-2"
              label="Region"
              value={region}
              options={regionOptions}
              onChange={(event) => {
                setRegion(event.target.value);
                resetPage();
              }}
            />
            <SelectDropdown
              className="md:col-span-2"
              label="City"
              value={city}
              options={cityOptions}
              onChange={(event) => {
                setCity(event.target.value);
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
                  setAccountStatus("All");
                  setRegion("All");
                  setCity("All");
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
            keyExtractor={({ customer }) => customer.id}
            sortKey={sortKey}
            sortDirection={sortDirection}
            manualSorting
            onSortChange={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
              resetPage();
            }}
            loading={!isHydrated}
            onRowClick={({ customer }) =>
              router.push(`/customers/${customer.id}`)
            }
            emptyTitle="No customers match your filters"
            emptyDescription="Adjust the search text or filter selections, or register a new customer."
            emptyAction={
              canCreate ? (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<UserPlus className="h-4 w-4" />}
                  onClick={() => router.push("/customers/new")}
                >
                  Register Customer
                </Button>
              ) : undefined
            }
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
