"use client";

import React, { useMemo, useState } from "react";
import { Wrench, X } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";

type RepairStatus = "Scheduled" | "In Progress" | "Awaiting Parts" | "Completed";

interface RepairJob {
  id: string;
  claimId: string;
  vehicle: string;
  owner: string;
  bay: string;
  quote: string;
  targetDate: string;
  status: RepairStatus;
}

const INITIAL_REPAIRS: RepairJob[] = [
  {
    id: "REP-401",
    claimId: "CLM-9482",
    vehicle: "2024 Polestar 2",
    owner: "Maya Lin",
    bay: "Bay 2 (ADAS)",
    quote: "$3,450",
    targetDate: "2026-12-03",
    status: "In Progress",
  },
  {
    id: "REP-402",
    claimId: "CLM-9479",
    vehicle: "2023 Volvo XC40",
    owner: "Marcus Vance",
    bay: "Bay 4 (Body)",
    quote: "$1,820",
    targetDate: "2026-12-04",
    status: "Scheduled",
  },
  {
    id: "REP-403",
    claimId: "CLM-9475",
    vehicle: "2025 Hyundai Ioniq 5",
    owner: "Elena Rostova",
    bay: "Bay 1 (Glass)",
    quote: "$1,140",
    targetDate: "2026-12-05",
    status: "Awaiting Parts",
  },
  {
    id: "REP-404",
    claimId: "CLM-9468",
    vehicle: "2024 Kia EV6",
    owner: "Maya Lin",
    bay: "Bay 3 (Paint)",
    quote: "$980",
    targetDate: "2026-12-01",
    status: "Completed",
  },
];

const REPAIR_STATUS_OPTIONS = [
  { value: "All", label: "All Repair Statuses" },
  { value: "Scheduled", label: "Scheduled" },
  { value: "In Progress", label: "In Progress" },
  { value: "Awaiting Parts", label: "Awaiting Parts" },
  { value: "Completed", label: "Completed" },
];

export default function RepairsPage() {
  const { showToast } = useToast();

  const [repairs, setRepairs] = useState<RepairJob[]>(INITIAL_REPAIRS);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [editingJob, setEditingJob] = useState<RepairJob | null>(null);
  const [editBay, setEditBay] = useState("");
  const [editQuote, setEditQuote] = useState("");
  const [editStatus, setEditStatus] = useState<RepairStatus>("Scheduled");
  const [confirmCompleteJob, setConfirmCompleteJob] = useState<RepairJob | null>(
    null
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repairs.filter((r) => {
      const matchesStatus = statusFilter === "All" || r.status === statusFilter;
      const matchesQuery =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.claimId.toLowerCase().includes(q) ||
        r.vehicle.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [repairs, query, statusFilter]);

  const pageSize = 5;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openEditModal(job: RepairJob) {
    setEditingJob(job);
    setEditBay(job.bay);
    setEditQuote(job.quote);
    setEditStatus(job.status);
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingJob) return;
    setRepairs((prev) =>
      prev.map((r) =>
        r.id === editingJob.id
          ? { ...r, bay: editBay, quote: editQuote, status: editStatus }
          : r
      )
    );
    showToast({
      type: "success",
      title: `Repair ${editingJob.id} updated`,
      message: "Workshop bay and status synced with policyholder portal.",
    });
    setEditingJob(null);
  }

  function handleMarkComplete() {
    if (!confirmCompleteJob) return;
    setRepairs((prev) =>
      prev.map((r) =>
        r.id === confirmCompleteJob.id ? { ...r, status: "Completed" } : r
      )
    );
    showToast({
      type: "success",
      title: `Repair ${confirmCompleteJob.id} completed`,
      message: "Vehicle ready for policyholder handover.",
    });
    setConfirmCompleteJob(null);
  }

  const columns: DataTableColumn<RepairJob>[] = [
    {
      key: "id",
      header: "Work Order",
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{r.id}</p>
          <p className="font-mono text-[11px] text-navy/60">{r.claimId}</p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & Owner",
      sortable: true,
      sortValue: (r) => r.vehicle,
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.vehicle}</p>
          <p className="text-xs text-navy/65">{r.owner}</p>
        </div>
      ),
    },
    {
      key: "bay",
      header: "Assigned Bay",
      render: (r) => <span className="text-xs font-medium">{r.bay}</span>,
    },
    {
      key: "target",
      header: "Target Handover",
      sortable: true,
      sortValue: (r) => r.targetDate,
      render: (r) => (
        <span className="font-mono text-xs text-navy/75">{r.targetDate}</span>
      ),
    },
    {
      key: "quote",
      header: "Authorized Quote",
      align: "right",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-navy">{r.quote}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <ActionButton
            intent="edit"
            size="xs"
            onClick={() => openEditModal(r)}
          />
          {r.status !== "Completed" && (
            <ActionButton
              intent="approve"
              size="xs"
              onClick={() => setConfirmCompleteJob(r)}
            >
              Complete
            </ActionButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="manage:repairs">
      <AppShell breadcrumbs={[{ label: "Garage Repairs" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Partner Garage Repair Queue"
            description="Manage bay assignments, update approved repair quotes, and certify post-repair vehicle readiness."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Wrench className="h-3.5 w-3.5" />
                Garage Operations
              </span>
            }
          />

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Work Orders
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search work order, claim ID, vehicle..."
              />
            </div>
            <div className="md:col-span-5">
              <SelectDropdown
                label="Filter by Repair Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={REPAIR_STATUS_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(r) => r.id}
            emptyTitle="No repair jobs match your filter"
            emptyDescription="Clear the search filter to inspect all workshop bays."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>

        {/* Edit Work Order Modal */}
        {editingJob && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setEditingJob(null)}
          >
            <form
              onSubmit={saveEdit}
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-base font-bold text-navy">
                    Update Work Order {editingJob.id}
                  </h2>
                  <p className="text-xs text-navy/65">{editingJob.vehicle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <TextInput
                label="Assigned Bay"
                required
                value={editBay}
                onChange={(e) => setEditBay(e.target.value)}
              />
              <TextInput
                label="Authorized Quote"
                required
                value={editQuote}
                onChange={(e) => setEditQuote(e.target.value)}
              />
              <SelectDropdown
                label="Repair Status"
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(e.target.value as RepairStatus)
                }
                options={REPAIR_STATUS_OPTIONS.filter((o) => o.value !== "All")}
              />

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton
                  intent="cancel"
                  onClick={() => setEditingJob(null)}
                />
                <ActionButton intent="save" type="submit" />
              </div>
            </form>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(confirmCompleteJob)}
          title={`Mark repair ${confirmCompleteJob?.id ?? ""} as Completed?`}
          description="Confirm that all ADAS calibrations and safety inspections are signed off before notifying the vehicle owner."
          confirmLabel="Confirm Completion"
          intent="success"
          onConfirm={handleMarkComplete}
          onCancel={() => setConfirmCompleteJob(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}
