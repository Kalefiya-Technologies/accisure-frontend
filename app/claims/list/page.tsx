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
import { listVisibleClaims, seesOnlyReferredClaims } from "@/app/lib/insurance-ops-core";
import {
  CLAIM_STATUS_OPTIONS,
  buildClaimListRows,
  claimDetailHref,
  claimRegisterHref,
  clampClaimListPage,
  filterClaimListRows,
  sortClaimListRows,
  type ClaimListRow,
  type ClaimListSortDirection,
} from "../claim-list-core";

const PAGE_SIZE = 8;
const linkClass = "font-semibold text-primary hover:underline";

function officerLabel(
  accountId: string | undefined,
  accounts: { id: string; firstName: string; lastName: string }[]
): string {
  if (!accountId) return "Unassigned";
  const account = accounts.find((entry) => entry.id === accountId);
  return account
    ? `${account.firstName} ${account.lastName}`.trim()
    : accountId;
}

function ClaimsListContent() {
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission, accounts } =
    useAuth();
  const assignedOnly = seesOnlyReferredClaims(effectivePermissions);
  const { state, isHydrated } = useInsuranceOps();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>("submittedAt");
  const [sortDirection, setSortDirection] =
    useState<ClaimListSortDirection>("desc");

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
        insurerId: currentUser.insurerId,
        roles: currentUser.roles,
      }
    : null;

  const visibleState = useMemo(() => {
    if (!actor) return { ...state, claims: [] };
    return { ...state, claims: listVisibleClaims(state, actor) };
  }, [actor, state]);

  const rows = useMemo(
    () => buildClaimListRows(visibleState),
    [visibleState]
  );
  const filteredRows = useMemo(
    () => filterClaimListRows(rows, { query, status }),
    [rows, query, status]
  );
  const sortedRows = useMemo(
    () => sortClaimListRows(filteredRows, sortKey, sortDirection),
    [filteredRows, sortKey, sortDirection]
  );
  const currentPage = clampClaimListPage(page, sortedRows.length, PAGE_SIZE);
  const pageRows = sortedRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const canCreate = hasPermission("claim:create");

  function resetPage() {
    setPage(1);
  }

  const columns: DataTableColumn<ClaimListRow>[] = [
    {
      key: "referenceNumber",
      header: "Claim number",
      sortable: true,
      sortValue: ({ claim }) => claim.referenceNumber,
      render: ({ claim }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {claim.referenceNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      sortable: true,
      sortValue: ({ customerName }) => customerName,
      render: ({ claim, customerName, customerMissing }) => (
        <div onClick={(event) => event.stopPropagation()}>
          {customerMissing ? (
            <p className="font-mono text-xs text-navy/65">{claim.customerId}</p>
          ) : (
            <>
              <Link href={`/customers/${claim.customerId}`} className={linkClass}>
                {customerName}
              </Link>
              <p className="font-mono text-xs text-navy/65">{claim.customerId}</p>
            </>
          )}
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      sortable: true,
      sortValue: ({ plate }) => plate,
      render: ({ claim, plate, vehicleExists }) => (
        <div onClick={(event) => event.stopPropagation()}>
          {vehicleExists ? (
            <Link
              href={`/vehicles/${claim.vehicleId}`}
              className={`font-mono text-sm ${linkClass}`}
            >
              {plate}
            </Link>
          ) : (
            <span className="font-mono text-sm text-midnight">{plate}</span>
          )}
        </div>
      ),
    },
    {
      key: "policyNumber",
      header: "Policy number",
      sortable: true,
      sortValue: ({ policyNumber }) => policyNumber,
      render: ({ claim, policyNumber, policyExists }) => (
        <div onClick={(event) => event.stopPropagation()}>
          {policyExists ? (
            <Link href={`/policies/${claim.policyId}`} className={linkClass}>
              {policyNumber}
            </Link>
          ) : (
            <span className="font-mono text-sm text-midnight">{policyNumber}</span>
          )}
        </div>
      ),
    },
    {
      key: "accidentDate",
      header: "Accident date",
      sortable: true,
      sortValue: ({ claim }) => claim.accidentDate,
      render: ({ claim }) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(claim.accidentDate)}
        </span>
      ),
    },
    {
      key: "assignee",
      header: "Assigned officer",
      render: ({ claim }) => (
        <span className="text-sm text-midnight">
          {officerLabel(claim.assignedOfficerAccountId, accounts)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Claim status",
      sortable: true,
      sortValue: ({ claim }) => claim.status,
      render: ({ claim }) => <StatusBadge status={claim.status} showDot />,
    },
    {
      key: "submittedAt",
      header: "Submission date",
      sortable: true,
      sortValue: ({ claim }) => claim.submittedAt,
      render: ({ claim }) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(claim.submittedAt)}
        </span>
      ),
    },
    {
      key: "updatedAt",
      header: "Last updated",
      sortable: true,
      sortValue: ({ claim }) => claim.updatedAt,
      render: ({ claim }) => (
        <span className="text-sm text-navy/80">
          {formatDisplayDate(claim.updatedAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ claim }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => router.push(claimDetailHref(claim.id))}
          />
        </div>
      ),
    },
  ];

  if (!isHydrated) {
    return <PageLoader label="Loading claims..." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={assignedOnly ? "Assigned Claims" : "Claims"}
        description={
          assignedOnly
            ? "Claims referred to you for fraud investigation. Other claims stay with the insurance officer."
            : "Register and review insurance claims. Claim approval is separate from settlement and payment."
        }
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
              onClick={() => router.push(claimRegisterHref())}
            >
              Register claim
            </Button>
          ) : undefined
        }
      />

      <section
        aria-label="Claim filters"
        className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end"
      >
        <div className="md:col-span-6">
          <label className="mb-1.5 block text-sm font-medium text-midnight">
            Search claims
          </label>
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              resetPage();
            }}
            placeholder="Claim number, customer, plate, policy, accident..."
          />
        </div>
        <SelectDropdown
          className="md:col-span-4"
          label="Status"
          value={status}
          options={CLAIM_STATUS_OPTIONS}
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
        keyExtractor={({ claim }) => claim.id}
        sortKey={sortKey}
        sortDirection={sortDirection}
        manualSorting
        onSortChange={(key, direction) => {
          setSortKey(key);
          setSortDirection(direction);
          resetPage();
        }}
        onRowClick={({ claim }) => router.push(claimDetailHref(claim.id))}
        emptyTitle="No claims match your filters"
        emptyDescription="Adjust the search text or filter selections."
      />

      <Pagination
        currentPage={currentPage}
        totalItems={sortedRows.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}

export default function ClaimsListPage() {
  const { effectivePermissions } = useAuth();
  const assignedOnly = seesOnlyReferredClaims(effectivePermissions);
  return (
    <RoleGuard requiredPermission="claim:view">
      <AppShell
        breadcrumbs={[
          {
            label: assignedOnly ? "Assigned Claims" : "Claims",
            href: "/claims/list",
          },
        ]}
      >
        <Suspense fallback={<PageLoader label="Loading claims..." />}>
          <ClaimsListContent />
        </Suspense>
      </AppShell>
    </RoleGuard>
  );
}
