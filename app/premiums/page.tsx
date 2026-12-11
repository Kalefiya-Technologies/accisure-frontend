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
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import {
  buildPremiumListRows,
  filterPremiumListRows,
  formatMoney,
  premiumDetailHref,
  premiumPaymentsHref,
  policyPremiumsHref,
  sortPremiumListRows,
  summarizePremiumListRows,
  type PremiumListRow,
  type PremiumListSortDirection,
} from "./premium-list-core";

const STATUS_OPTIONS = [
  { value: "All", label: "All statuses" },
  { value: "Due", label: "Due" },
  { value: "Overdue", label: "Overdue" },
  { value: "Paid", label: "Paid" },
  { value: "Waived", label: "Waived" },
  { value: "Cancelled", label: "Cancelled" },
];

const PAGE_SIZE = 8;
const panel = "rounded-lg border border-border bg-card";

function premiumStatusBadge(status: PremiumListRow["displayStatus"]) {
  return (
    <StatusBadge
      status={status}
      tone={status === "Overdue" ? "error" : undefined}
    />
  );
}

function PremiumsPageContent() {
  const router = useRouter();
  const { state: rawState, isHydrated } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const today = useTodayDateOnly();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] =
    useState<PremiumListSortDirection>("asc");

  const rows = useMemo(() => buildPremiumListRows(state, today), [state, today]);
  const filteredRows = useMemo(
    () =>
      filterPremiumListRows(rows, {
        query,
        status,
      }),
    [rows, query, status]
  );
  const summary = useMemo(
    () => summarizePremiumListRows(filteredRows),
    [filteredRows]
  );

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<PremiumListRow>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice Number",
      sortable: true,
      sortValue: ({ premium }) => premium.invoiceNumber,
      render: ({ premium }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {premium.invoiceNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      sortable: true,
      sortValue: ({ customerName }) => customerName,
      render: ({ customerName, premium }) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            href={`/customers/${premium.customerId}`}
            className="font-semibold text-midnight hover:text-primary"
          >
            {customerName}
          </Link>
        </div>
      ),
    },
    {
      key: "policyNumber",
      header: "Policy Number",
      sortable: true,
      sortValue: ({ policyNumber }) => policyNumber,
      render: ({ policyNumber, premium }) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            href={policyPremiumsHref(premium.policyId)}
            className="font-semibold text-midnight hover:text-primary"
          >
            {policyNumber}
          </Link>
        </div>
      ),
    },
    {
      key: "issueDate",
      header: "Issue Date",
      sortable: true,
      sortValue: ({ premium }) => premium.createdAt,
      render: ({ premium }) => (
        <span className="font-mono text-xs text-navy/75">
          {formatDisplayDate(premium.createdAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      sortable: true,
      sortValue: ({ premium }) => premium.dueDate,
      render: ({ premium }) => (
        <span className="font-mono text-xs text-navy/75">
          {formatDisplayDate(premium.dueDate)}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Total Amount",
      align: "right",
      sortable: true,
      sortValue: ({ premium }) => premium.amount,
      render: ({ premium }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {formatMoney(premium.amount, premium.currency)}
        </span>
      ),
    },
    {
      key: "amountPaid",
      header: "Amount Paid",
      align: "right",
      sortable: true,
      sortValue: ({ amountPaid }) => amountPaid,
      render: ({ amountPaid, premium }) => (
        <span className="font-mono text-xs text-midnight">
          {formatMoney(amountPaid, premium.currency)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Outstanding Balance",
      align: "right",
      sortable: true,
      sortValue: ({ balanceRemaining }) => balanceRemaining,
      render: ({ balanceRemaining, premium }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {formatMoney(balanceRemaining, premium.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Payment Status",
      sortable: true,
      sortValue: ({ displayStatus }) => displayStatus,
      render: ({ displayStatus }) => premiumStatusBadge(displayStatus),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ premium }) => (
        <div
          className="flex flex-wrap items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(premiumDetailHref(premium.id))}
          >
            View Invoice
          </ActionButton>
          <Button
            variant="outline"
            size="xs"
            onClick={() => router.push(premiumPaymentsHref(premium.id))}
          >
            View Payments
          </Button>
        </div>
      ),
    },
  ];

  const selectedSortColumn = columns.find((column) => column.key === sortKey);
  const sortedRows = sortPremiumListRows(
    filteredRows,
    selectedSortColumn?.sortValue,
    sortDirection
  );
  const pagedRows = sortedRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const summaryCards = [
    {
      label: "Total Invoices",
      value: String(summary.totalInvoices),
    },
    {
      label: "Total Collected",
      value: formatMoney(summary.totalCollected, summary.currency),
    },
    {
      label: "Outstanding Balance",
      value: formatMoney(summary.outstandingBalance, summary.currency),
    },
    {
      label: "Overdue Invoices",
      value: String(summary.overdueInvoices),
    },
  ];

  return (
    <RoleGuard requiredPermission="premium:view">
      <AppShell breadcrumbs={[{ label: "Premiums" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Premiums"
            description="Browse premium invoices and payment balances. Record and verify payments from an invoice detail page. Payment Administrators manage collections; underwriters manage premium rules separately."
            badge={
              <StatusBadge
                status={`${filteredRows.length} records`}
                tone="neutral"
                showIcon={false}
              />
            }
          />

          <section
            aria-label="Premium summary"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {summaryCards.map((card) => (
              <div key={card.label} className={`${panel} p-4`}>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-3xl text-navy">
                  {card.value}
                </p>
              </div>
            ))}
          </section>

          <section
            aria-label="Premium filters"
            className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-8">
              <label className="mb-1.5 block text-sm font-medium text-midnight">
                Search invoices
              </label>
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  resetPage();
                }}
                placeholder="Invoice, policy, customer, ID..."
              />
            </div>
            <SelectDropdown
              className="md:col-span-4"
              label="Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={(event) => {
                setStatus(event.target.value);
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
            keyExtractor={({ premium }) => premium.id}
            sortKey={sortKey}
            sortDirection={sortDirection}
            manualSorting
            onSortChange={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
              resetPage();
            }}
            loading={!isHydrated}
            onRowClick={({ premium }) =>
              router.push(premiumDetailHref(premium.id))
            }
            emptyTitle="No premium invoices match your filters"
            emptyDescription="Adjust the search text or status filter."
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

export default function PremiumsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading premiums..." />}>
      <PremiumsPageContent />
    </Suspense>
  );
}
