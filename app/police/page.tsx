"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { isPoliceApiSession } from "@/app/lib/nest-fetch";
import {
  POLICE_INVESTIGATION_STATUSES,
  listPoliceInvestigations,
  presentPoliceInvestigation,
  type PoliceInvestigation,
  type PoliceInvestigationSource,
} from "@/app/police/police-core";
import {
  EMPTY_POLICE,
  openDirectPoliceCase,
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

function parsePlates(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function PoliceInvestigationsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { currentUser, effectivePermissions, hasPermission, isHydrated } = useAuth();
  const policeState = useSyncExternalStore(
    subscribePolice,
    readPolice,
    () => EMPTY_POLICE
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);

  const [showDirectForm, setShowDirectForm] = useState(false);
  const [directLocation, setDirectLocation] = useState("");
  const [directPlates, setDirectPlates] = useState("");
  const [directSummary, setDirectSummary] = useState("");
  const [directError, setDirectError] = useState<string | null>(null);
  const [directSubmitting, setDirectSubmitting] = useState(false);

  const policePortal = isPoliceApiSession();
  const canOpenDirect = policePortal && hasPermission("police:investigate");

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
        row.policeOrganizationName ?? "",
        row.location,
        row.summary,
        ...(row.plateNumbers ?? []),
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

  async function handleOpenDirect(event: React.FormEvent) {
    event.preventDefault();
    setDirectError(null);
    setDirectSubmitting(true);
    const outcome = await openDirectPoliceCase({
      location: directLocation,
      summary: directSummary,
      plateNumbers: parsePlates(directPlates),
    });
    setDirectSubmitting(false);
    if (outcome.error) {
      setDirectError(outcome.error);
      return;
    }
    setDirectLocation("");
    setDirectPlates("");
    setDirectSummary("");
    setShowDirectForm(false);
    showToast({
      type: "success",
      title: "Investigation opened",
      message: "Direct roadside case created.",
    });
    if (outcome.id) {
      router.push(`/police/${outcome.id}`);
    }
  }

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
      key: "source",
      header: policePortal ? "Source" : "Station / Source",
      render: (row) => (
        <div className="space-y-0.5">
          <span className="text-xs font-medium text-midnight">
            {row.source ? SOURCE_LABEL[row.source] : "Insurer referral"}
          </span>
          {!policePortal && row.policeOrganizationName ? (
            <p className="text-xs text-navy/65">{row.policeOrganizationName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "location",
      header: "Location & Plates",
      render: (row) => (
        <div className="space-y-0.5">
          <span className="text-sm text-midnight">{row.location || "—"}</span>
          {row.plateNumbers && row.plateNumbers.length > 0 ? (
            <p className="font-mono text-xs text-navy/65">
              {row.plateNumbers.join(", ")}
            </p>
          ) : null}
        </div>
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

  const content = !isHydrated ? (
    <PageLoader label="Loading investigations..." />
  ) : (
    <div className="space-y-5">
      <PageHeader
        title="Police investigations"
        description={
          policePortal
            ? "External Traffic Police cases from insurer referrals, direct roadside incidents, and public guest reports. Findings and reports stay private until permitted to linked insurers."
            : "Traffic Police cases linked to your company via referrals or vehicle plate matches. Findings and reports are only visible once permitted by Traffic Police."
        }
        badge={
          <StatusBadge
            status={`${filtered.length} records`}
            tone="neutral"
            showIcon={false}
          />
        }
        actions={
          canOpenDirect ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowDirectForm((prev) => !prev)}
            >
              {showDirectForm ? "Close form" : "Open roadside case"}
            </Button>
          ) : undefined
        }
      />

      {canOpenDirect && showDirectForm ? (
        <form
          onSubmit={handleOpenDirect}
          className={`${panel} grid gap-3 p-5 md:grid-cols-2`}
        >
          <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
            Open direct roadside investigation
          </h2>
          {directError ? (
            <div className="md:col-span-2">
              <AlertBanner type="error" message={directError} />
            </div>
          ) : null}
          <TextInput
            label="Location (optional)"
            placeholder="e.g. Bole Road near Edna Mall"
            value={directLocation}
            onChange={(event) => setDirectLocation(event.target.value)}
          />
          <TextInput
            label="Involved vehicle plate numbers (optional, comma-separated)"
            placeholder="e.g. AA-12345, OR-99812"
            value={directPlates}
            onChange={(event) => setDirectPlates(event.target.value)}
          />
          <TextArea
            className="md:col-span-2"
            label="Incident summary"
            required
            value={directSummary}
            onChange={(event) => setDirectSummary(event.target.value)}
            helperText="At least 10 characters. Matching insurers are linked silently by plate number and see nothing until you permit release."
          />
          <div className="md:col-span-2 flex gap-2">
            <Button type="submit" variant="primary" loading={directSubmitting}>
              Create roadside case
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowDirectForm(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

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
            placeholder="Reference, plate number, location, station..."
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
        emptyDescription={
          policePortal
            ? "Open a roadside case, triage a public guest report, or wait for an insurer referral."
            : "Cases appear here after your company refers an accident or Traffic Police permits a plate-matched report."
        }
      />

      <Pagination
        currentPage={currentPage}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );

  if (policePortal) {
    return (
      <PoliceGuard breadcrumbs={[{ label: "Police Investigations" }]}>
        {content}
      </PoliceGuard>
    );
  }

  return (
    <RoleGuard requiredPermission="police:view">
      <AppShell breadcrumbs={[{ label: "Police Investigations" }]}>
        {content}
      </AppShell>
    </RoleGuard>
  );
}
