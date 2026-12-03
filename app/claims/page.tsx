"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, FilePlus2, X } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  DatePicker,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  useToast,
} from "@/app/components/ui";

import type { ClaimLifecycleStatus } from "@/app/lib/dashboard-types";

type ClaimStatus = ClaimLifecycleStatus;

interface ClaimEntry {
  id: string;
  policyNumber: string;
  policyholder: string;
  vehicle: string;
  incidentType: string;
  incidentDate: string;
  estimatedPayout: string;
  aiConfidence: number;
  status: ClaimStatus;
  summary: string;
}

const STATUS_FILTER_OPTIONS = [
  { value: "All", label: "All Statuses" },
  { value: "Draft", label: "Draft" },
  { value: "Submitted", label: "Submitted" },
  { value: "Under Review", label: "Under Review" },
  { value: "Assessment Pending", label: "Assessment Pending" },
  { value: "Investigation Pending", label: "Investigation Pending" },
  { value: "Awaiting Documents", label: "Awaiting Documents" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "Closed", label: "Closed" },
];

type PendingAction =
  | { type: "approve"; claim: ClaimEntry }
  | { type: "reject"; claim: ClaimEntry }
  | { type: "delete"; claim: ClaimEntry }
  | null;

export default function ClaimsPage() {
  const { hasPermission } = useAuth();
  const { emitSystemNotification } = useNotifications();
  const { showToast } = useToast();

  const [claims, setClaims] = useState<ClaimEntry[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [page, setPage] = useState(1);
  const [selectedClaim, setSelectedClaim] = useState<ClaimEntry | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const canReview = hasPermission("review:claims");
  const canCreate = hasPermission("create:claim");
  const canDelete = hasPermission("manage:users");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return claims.filter((c) => {
      const matchesStatus =
        statusFilter === "All" || c.status === statusFilter;
      const matchesDate = !fromDate || c.incidentDate >= fromDate;
      const matchesQuery =
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.policyholder.toLowerCase().includes(q) ||
        c.vehicle.toLowerCase().includes(q) ||
        c.incidentType.toLowerCase().includes(q);
      return matchesStatus && matchesDate && matchesQuery;
    });
  }, [claims, query, statusFilter, fromDate]);

  const pageSize = 5;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function executeConfirmedAction() {
    if (!pendingAction) return;
    const { type, claim } = pendingAction;

    if (type === "approve") {
      setClaims((prev) =>
        prev.map((c) => (c.id === claim.id ? { ...c, status: "Approved" } : c))
      );
      emitSystemNotification({
        title: `Claim ${claim.id} approved`,
        message: `Settlement authorization completed for ${claim.policyholder}.`,
        type: "Approval",
        relatedModule: "Claim Operations",
        relatedRecord: claim.id,
        href: "/claims",
        requiredPermission: "claim:view",
        targetPermission: "claim:view",
      });
      showToast({
        type: "success",
        title: `Claim ${claim.id} approved`,
        message: "Settlement authorization has been recorded.",
      });
    } else if (type === "reject") {
      setClaims((prev) =>
        prev.map((c) => (c.id === claim.id ? { ...c, status: "Rejected" } : c))
      );
      emitSystemNotification({
        title: `Claim ${claim.id} rejected`,
        message: `Claim decision updated to Rejected for ${claim.policyholder}.`,
        type: "Alert",
        relatedModule: "Claim Operations",
        relatedRecord: claim.id,
        href: "/claims",
        requiredPermission: "claim:view",
        targetPermission: "claim:view",
      });
      showToast({
        type: "warning",
        title: `Claim ${claim.id} rejected`,
        message: "Claimant has been notified with reason details.",
      });
    } else if (type === "delete") {
      setClaims((prev) => prev.filter((c) => c.id !== claim.id));
      if (selectedClaim?.id === claim.id) setSelectedClaim(null);
      showToast({
        type: "info",
        title: `Claim ${claim.id} removed`,
        message: "Record archived from active queue.",
      });
    }

    setPendingAction(null);
    window.dispatchEvent(new Event("accisure:claims-updated"));
  }

  const columns: DataTableColumn<ClaimEntry>[] = [
    {
      key: "id",
      header: "Claim",
      sortable: true,
      sortValue: (c) => c.id,
      render: (c) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{c.id}</p>
          <p className="text-[11px] text-navy/60">{c.policyNumber}</p>
        </div>
      ),
    },
    {
      key: "incident",
      header: "Incident & Vehicle",
      sortable: true,
      sortValue: (c) => c.incidentType,
      render: (c) => (
        <div>
          <p className="font-semibold text-navy">{c.incidentType}</p>
          <p className="text-xs text-navy/65">
            {c.vehicle} &middot; {c.policyholder}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      sortable: true,
      sortValue: (c) => c.incidentDate,
      render: (c) => (
        <span className="font-mono text-xs text-navy/75">
          {c.incidentDate}
        </span>
      ),
    },
    {
      key: "ai",
      header: "AI Score",
      sortable: true,
      sortValue: (c) => c.aiConfidence,
      render: (c) => (
        <span className="font-mono text-xs font-semibold text-navy">
          {c.aiConfidence}%
        </span>
      ),
    },
    {
      key: "payout",
      header: "Estimate",
      align: "right",
      render: (c) => (
        <span className="font-mono text-xs font-bold text-navy">
          {c.estimatedPayout}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (c) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionButton
            intent="view"
            size="xs"
            onClick={() => setSelectedClaim(c)}
          />
          {canReview && c.status !== "Approved" && (
            <ActionButton
              intent="approve"
              size="xs"
              iconOnly
              onClick={() => setPendingAction({ type: "approve", claim: c })}
            />
          )}
          {canReview && c.status !== "Rejected" && (
            <ActionButton
              intent="reject"
              size="xs"
              iconOnly
              onClick={() => setPendingAction({ type: "reject", claim: c })}
            />
          )}
          {canDelete && (
            <ActionButton
              intent="delete"
              size="xs"
              iconOnly
              onClick={() => setPendingAction({ type: "delete", claim: c })}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="view:claims">
      <AppShell breadcrumbs={[{ label: "Claims Queue" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Motor Claims Queue"
            description="Search and filter claims, review triage summaries, and record claim decisions."
            actions={
              canCreate ? (
                <Link
                  href="/claims/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-card shadow-xs transition hover:bg-primary/90"
                >
                  <FilePlus2 className="h-4 w-4" />
                  File New Claim
                </Link>
              ) : null
            }
          />

          {/* Search & Filter Toolbar */}
          <div className="grid gap-3 rounded-xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Claims
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search ID, driver, vehicle, incident..."
              />
            </div>

            <div className="md:col-span-3">
              <SelectDropdown
                label="Status Filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={STATUS_FILTER_OPTIONS}
              />
            </div>

            <div className="md:col-span-3">
              <DatePicker
                label="Incident From Date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="md:col-span-1">
              <ActionButton
                intent="cancel"
                size="md"
                fullWidth
                onClick={() => {
                  setQuery("");
                  setStatusFilter("All");
                  setFromDate("");
                  setPage(1);
                }}
              >
                Reset
              </ActionButton>
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(c) => c.id}
            onRowClick={(c) => setSelectedClaim(c)}
            selectedKey={selectedClaim?.id}
            emptyTitle="No claims match your filters"
            emptyDescription="Adjust the search text, status dropdown, or date filter."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>

        {/* Claim Detail Inspector Drawer/Modal */}
        {selectedClaim && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setSelectedClaim(null)}
          >
            <div
              className="w-full max-w-lg rounded-xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-navy/10 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      {selectedClaim.id}
                    </span>
                    <StatusBadge status={selectedClaim.status} />
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-navy">
                    {selectedClaim.incidentType}
                  </h2>
                  <p className="text-xs text-navy/65">
                    {selectedClaim.vehicle} &middot;{" "}
                    {selectedClaim.policyholder} ({selectedClaim.policyNumber})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedClaim(null)}
                  aria-label="Close claim inspector"
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page hover:text-navy"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-page p-4 text-xs">
                  <div>
                    <span className="text-navy/60">Incident Date</span>
                    <p className="mt-0.5 font-mono font-semibold text-navy">
                      {selectedClaim.incidentDate}
                    </p>
                  </div>
                  <div>
                    <span className="text-navy/60">Estimated Payout</span>
                    <p className="mt-0.5 font-mono text-sm font-bold text-primary">
                      {selectedClaim.estimatedPayout}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-navy/10 bg-page p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-navy">
                    <ClipboardList className="h-4 w-4 text-navy/55" />
                    Triage summary ({selectedClaim.aiConfidence}% confidence)
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-navy/85">
                    {selectedClaim.summary}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-2">
                {canReview && (
                  <>
                    <ActionButton
                      intent="approve"
                      onClick={() => {
                        setSelectedClaim(null);
                        setPendingAction({
                          type: "approve",
                          claim: selectedClaim,
                        });
                      }}
                    />
                    <ActionButton
                      intent="reject"
                      onClick={() => {
                        setSelectedClaim(null);
                        setPendingAction({
                          type: "reject",
                          claim: selectedClaim,
                        });
                      }}
                    />
                  </>
                )}
                <ActionButton
                  intent="cancel"
                  onClick={() => setSelectedClaim(null)}
                >
                  Close
                </ActionButton>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Dialog (ACC-FND-FR-008) */}
        <ConfirmDialog
          open={Boolean(pendingAction)}
          title={
            pendingAction?.type === "approve"
              ? `Approve claim ${pendingAction.claim.id}?`
              : pendingAction?.type === "reject"
              ? `Reject claim ${pendingAction.claim.id}?`
              : `Delete claim ${pendingAction?.claim.id ?? ""}?`
          }
          description={
            pendingAction?.type === "approve"
              ? `Confirming approval authorizes ${pendingAction.claim.estimatedPayout} for settlement.`
              : pendingAction?.type === "reject"
              ? "Rejecting this claim will notify the policyholder and move the record to Rejected status."
              : "This action removes the claim record from the active queue."
          }
          confirmLabel={
            pendingAction?.type === "approve"
              ? "Approve Claim"
              : pendingAction?.type === "reject"
              ? "Reject Claim"
              : "Delete Record"
          }
          intent={
            pendingAction?.type === "approve" ? "success" : "danger"
          }
          onConfirm={executeConfirmedAction}
          onCancel={() => setPendingAction(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}
