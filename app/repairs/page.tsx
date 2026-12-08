"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { Wrench } from "lucide-react";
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
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import {
  EMPTY_WORKFLOW,
  changeRepairJob,
  readWorkflow,
  saveRepairJob,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";

const REPAIR_STATUS_OPTIONS = [
  { value: "All", label: "All repair statuses" },
  { value: "Assigned", label: "Assigned" },
  { value: "Estimate Submitted", label: "Estimate submitted" },
  { value: "Estimate Approved", label: "Estimate approved" },
  { value: "Changes Requested", label: "Changes requested" },
  { value: "In Progress", label: "In progress" },
  { value: "On Hold", label: "On hold" },
  { value: "Completed", label: "Completed" },
  { value: "Rework", label: "Rework" },
];

export default function RepairsPage() {
  const { showToast } = useToast();
  const { currentUser } = useAuth();
  const workflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [claimId, setClaimId] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [owner, setOwner] = useState("");
  const [garageId, setGarageId] = useState("");
  const [estimate, setEstimate] = useState("");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workflow.repairs.filter((job) => {
      const matchesStatus = statusFilter === "All" || job.status === statusFilter;
      const matchesQuery =
        !q ||
        job.id.toLowerCase().includes(q) ||
        job.claimId.toLowerCase().includes(q) ||
        job.vehicle.toLowerCase().includes(q) ||
        job.owner.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [workflow.repairs, query, statusFilter]);

  const pageSize = 5;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function createJob(event: React.FormEvent) {
    event.preventDefault();
    if (!currentUser) return;
    const result = saveRepairJob(currentUser.id, {
      claimId,
      garageId,
      vehicle,
      owner,
    });
    if (!result.ok) {
      showToast({
        type: "error",
        title: "Unable to assign repair",
        message: result.error ?? "Check the claim and vehicle details.",
      });
      return;
    }
    showToast({
      type: "success",
      title: "Repair assigned",
      message: "The garage job was created as Assigned.",
    });
    setClaimId("");
    setVehicle("");
    setOwner("");
    setGarageId("");
  }

  const columns: DataTableColumn<(typeof workflow.repairs)[number]>[] = [
    {
      key: "id",
      header: "Work order",
      render: (job) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{job.id}</p>
          <p className="font-mono text-xs text-navy/60">{job.claimId}</p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & owner",
      render: (job) => (
        <div>
          <p className="font-semibold text-navy">{job.vehicle}</p>
          <p className="text-xs text-navy/65">{job.owner}</p>
        </div>
      ),
    },
    {
      key: "estimate",
      header: "Estimate",
      render: (job) => (
        <span className="font-mono text-xs">{job.estimateAmount || "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (job) => <StatusBadge status={job.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (job) => (
        <div className="flex flex-wrap justify-end gap-1">
          <ActionButton
            intent="edit"
            size="xs"
            onClick={() => {
              const next = window.prompt("Estimate amount", job.estimateAmount);
              if (next == null) return;
              changeRepairJob(job.id, {
                estimateAmount: next,
                status: "Estimate Submitted",
              });
            }}
          >
            Estimate
          </ActionButton>
          <ActionButton
            intent="approve"
            size="xs"
            onClick={() =>
              changeRepairJob(job.id, { status: "Estimate Approved" })
            }
          >
            Approve estimate
          </ActionButton>
          <ActionButton
            intent="edit"
            size="xs"
            onClick={() => changeRepairJob(job.id, { status: "On Hold" })}
          >
            Hold
          </ActionButton>
          <ActionButton
            intent="approve"
            size="xs"
            onClick={() => changeRepairJob(job.id, { status: "Completed" })}
          >
            Complete
          </ActionButton>
          <ActionButton
            intent="edit"
            size="xs"
            onClick={() => changeRepairJob(job.id, { status: "Rework" })}
          >
            Rework
          </ActionButton>
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="repair:manage">
      <AppShell breadcrumbs={[{ label: "Garage Repairs" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Repair coordination"
            description="Assign garage jobs, collect estimates, track progress, hold work, complete repairs, and open rework."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <Wrench className="h-3.5 w-3.5" />
                {workflow.repairs.length} jobs
              </span>
            }
          />

          <form
            className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 md:grid-cols-2"
            onSubmit={createJob}
          >
            <TextInput
              label="Claim ID"
              required
              value={claimId}
              onChange={(event) => setClaimId(event.target.value)}
            />
            <SelectDropdown
              label="Garage"
              value={garageId}
              options={[
                { value: "", label: "Select an approved garage" },
                ...workflow.garages
                  .filter((garage) => garage.status === "Approved")
                  .map((garage) => ({
                    value: garage.id,
                    label: garage.name,
                  })),
              ]}
              onChange={(event) => setGarageId(event.target.value)}
            />
            <TextInput
              label="Vehicle"
              required
              value={vehicle}
              onChange={(event) => setVehicle(event.target.value)}
            />
            <TextInput
              label="Owner"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
            />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary">
                Assign repair
              </Button>
            </div>
          </form>

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <SearchInput
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  setPage(1);
                }}
                placeholder="Search work order, claim, vehicle..."
              />
            </div>
            <div className="md:col-span-5">
              <SelectDropdown
                label="Filter by status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                options={REPAIR_STATUS_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(job) => job.id}
            emptyTitle="No repair jobs"
            emptyDescription="Assign a garage after a claim is approved. Empty is expected until then."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />

          {paged[0] ? (
            <div className="space-y-2 rounded-2xl border border-navy/10 bg-card p-4">
              <TextInput
                label="Progress / estimate notes"
                value={estimate}
                onChange={(event) => setEstimate(event.target.value)}
              />
              <TextArea
                label="Progress photographs description"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  changeRepairJob(paged[0].id, {
                    estimateAmount: estimate,
                    progressNotes: notes,
                    status: "In Progress",
                  });
                  showToast({
                    type: "success",
                    title: "Progress saved",
                    message: "Repair notes were stored on the first visible job.",
                  });
                }}
              >
                Save progress on first visible job
              </Button>
            </div>
          ) : null}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
