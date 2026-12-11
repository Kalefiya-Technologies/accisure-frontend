"use client";

import { FormEvent, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  SelectDropdown,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import {
  readPlatformCompliance,
  setCorrectiveActionStatus,
  upsertCorrectiveAction,
  type CorrectiveAction,
  type CorrectiveActionStatus,
} from "@/app/lib/platform-compliance";

const STATUSES: CorrectiveActionStatus[] = [
  "Pending",
  "In Progress",
  "Completed",
  "Overdue",
];

export default function CorrectiveActionsPage() {
  const { showToast } = useToast();
  const [actions, setActions] = useState<CorrectiveAction[]>([]);
  const [issueOptions, setIssueOptions] = useState<{ value: string; label: string }[]>([]);
  const [form, setForm] = useState({
    issueId: "",
    companyName: "",
    title: "",
    owner: "",
    dueAt: "",
    notes: "",
  });

  useEffect(() => {
    const state = readPlatformCompliance();
    setActions(state.correctiveActions);
    setIssueOptions(
      state.issues.map((issue) => ({
        value: issue.id,
        label: `${issue.id} · ${issue.companyName}`,
      }))
    );
    if (state.issues[0]) {
      setForm((prev) => ({
        ...prev,
        issueId: state.issues[0].id,
        companyName: state.issues[0].companyName,
      }));
    }
  }, []);

  const columns: DataTableColumn<CorrectiveAction>[] = [
    {
      key: "title",
      header: "Action",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.title}</p>
          <p className="text-[11px] text-navy/55">
            {row.companyName} · Issue {row.issueId}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "due",
      header: "Due",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {new Date(row.dueAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "owner",
      header: "Owner",
      render: (row) => <span className="text-sm text-navy/80">{row.owner}</span>,
    },
    {
      key: "actions",
      header: "Update",
      align: "right",
      render: (row) => (
        <SelectDropdown
          value={row.status}
          onChange={(event) => {
            const status = event.target.value as CorrectiveActionStatus;
            setActions(setCorrectiveActionStatus(row.id, status).correctiveActions);
            showToast({ type: "success", title: "Action updated", message: row.id });
          }}
          options={STATUSES.map((status) => ({ value: status, label: status }))}
        />
      ),
    },
  ];

  function onCreate(event: FormEvent) {
    event.preventDefault();
    const next = upsertCorrectiveAction({
      issueId: form.issueId || "UNASSIGNED",
      companyName: form.companyName,
      title: form.title,
      status: "Pending",
      owner: form.owner,
      dueAt: form.dueAt || new Date().toISOString(),
      notes: form.notes,
    });
    setActions(next.correctiveActions);
    setForm((prev) => ({ ...prev, title: "", notes: "", dueAt: "" }));
    showToast({
      type: "success",
      title: "Corrective action created",
      message: "Tracked against the selected issue.",
    });
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Corrective Actions" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Corrective Actions"
            description="Assign and track remediation work for open compliance issues."
          />

          <form onSubmit={onCreate} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            <SelectDropdown
              label="Related issue"
              value={form.issueId}
              onChange={(event) => {
                const issueId = event.target.value;
                const option = issueOptions.find((entry) => entry.value === issueId);
                const companyName = option?.label.split(" · ")[1] ?? form.companyName;
                setForm((prev) => ({ ...prev, issueId, companyName }));
              }}
              options={
                issueOptions.length > 0
                  ? issueOptions
                  : [{ value: "", label: "No issues yet" }]
              }
            />
            <TextInput
              label="Company"
              value={form.companyName}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, companyName: event.target.value }))
              }
              required
            />
            <TextInput
              label="Action title"
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              required
            />
            <TextInput
              label="Owner"
              value={form.owner}
              onChange={(event) => setForm((prev) => ({ ...prev, owner: event.target.value }))}
              required
            />
            <TextInput
              label="Due date"
              type="date"
              value={form.dueAt ? form.dueAt.slice(0, 10) : ""}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  dueAt: event.target.value
                    ? new Date(`${event.target.value}T00:00:00.000Z`).toISOString()
                    : "",
                }))
              }
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Notes"
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                rows={3}
              />
            </div>
            <div>
              <Button type="submit">Create action</Button>
            </div>
          </form>

          <DataTable
            data={actions}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No corrective actions"
            emptyDescription="Create remediation tasks for open compliance issues."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
