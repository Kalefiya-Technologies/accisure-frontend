"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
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
import { formatDisplayDate } from "@/app/lib/date-utils";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EXTERNAL_ASSESSMENT_SCOPES,
  EXTERNAL_ASSESSMENT_STATUS_LABELS,
  listCompanyAssessorAssignments,
  scopeLabel,
  statusLabel,
  type ExternalAssessmentRecord,
} from "@/app/lib/assessor-api";

const PAGE_SIZE = 10;

export default function CompanyAssessorsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<ExternalAssessmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [scopeFilter, setScopeFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await listCompanyAssessorAssignments({
          status: statusFilter,
          scope: scopeFilter,
          q: query,
        })
      );
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, scopeFilter]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      [
        row.referenceNumber,
        row.assessorFirmName,
        row.snapshot.accidentRef,
        row.snapshot.claimRef ?? "",
        row.snapshot.vehiclePlate ?? "",
        row.snapshot.location,
        scopeLabel(row.scope),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [query, rows]);

  const currentPage = Math.max(
    1,
    Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))
  );
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const columns: DataTableColumn<ExternalAssessmentRecord>[] = [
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
      key: "assessorFirmName",
      header: "Assessor Firm",
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-midnight">
            {row.assessorFirmName}
          </p>
          <p className="font-mono text-xs text-navy/65">
            {row.assessorLicenseNumber}
          </p>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Scope & Record",
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-midnight">
            {scopeLabel(row.scope)}
          </p>
          <p className="font-mono text-xs text-navy/65">
            {row.snapshot.claimRef ?? row.snapshot.accidentRef}
          </p>
        </div>
      ),
    },
    {
      key: "estimate",
      header: "Est. Loss (ETB)",
      render: (row) => (
        <span className="text-sm text-midnight">
          {row.reportVisible &&
          row.report &&
          row.report.estimatedLossAmount !== null
            ? row.report.estimatedLossAmount.toLocaleString()
            : "—"}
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
      render: (row) => <StatusBadge status={statusLabel(row.status)} showDot />,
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
            onClick={() => router.push(`/assessors/${row.id}`)}
          />
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="assessor:view">
      <AppShell breadcrumbs={[{ label: "External Assessors" }]}>
        <div className="space-y-5">
          <PageHeader
            title="External independent assessors"
            description="Track instructions sent to licensed external loss assessors and review submitted reports. Instruct a firm directly from any Accident or Claim detail page."
            badge={
              <StatusBadge
                status={`${filtered.length} instructions`}
                tone="neutral"
                showIcon={false}
              />
            }
            actions={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Refresh
              </Button>
            }
          />

          {error ? <AlertBanner type="error" message={error} /> : null}

          <section className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <label className="mb-1.5 block text-sm font-medium text-midnight">
                Search instructions
              </label>
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  setPage(1);
                }}
                placeholder="Reference, firm, accident, claim, plate..."
              />
            </div>
            <SelectDropdown
              className="md:col-span-3"
              label="Scope"
              value={scopeFilter}
              options={[
                { value: "ALL", label: "All scopes" },
                ...EXTERNAL_ASSESSMENT_SCOPES,
              ]}
              onChange={(event) => {
                setScopeFilter(event.target.value);
                setPage(1);
              }}
            />
            <SelectDropdown
              className="md:col-span-3"
              label="Status"
              value={statusFilter}
              options={[
                { value: "ALL", label: "All statuses" },
                ...Object.entries(EXTERNAL_ASSESSMENT_STATUS_LABELS).map(
                  ([value, label]) => ({ value, label })
                ),
              ]}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            />
            <div className="md:col-span-1 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setScopeFilter("ALL");
                  setStatusFilter("ALL");
                  setPage(1);
                }}
              >
                Reset
              </Button>
            </div>
          </section>

          {loading ? (
            <PageLoader label="Loading external assessor instructions..." />
          ) : (
            <>
              <DataTable
                data={pageRows}
                columns={columns}
                keyExtractor={(row) => row.id}
                onRowClick={(row) => router.push(`/assessors/${row.id}`)}
                emptyTitle="No external assessor instructions"
                emptyDescription="Open an Accident or Claim and click Instruct Independent Assessor to send an assignment."
              />
              <Pagination
                currentPage={currentPage}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
