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
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  nestComplianceState,
  nestSetIssueStatus,
  nestUpsertIssue,
} from "@/app/lib/platform-ops-api";
import { nestListCompanies } from "@/app/lib/tenants-api";
import {
  readPlatformCompliance,
  setComplianceIssueStatus,
  upsertComplianceIssue,
  type ComplianceIssue,
  type ComplianceIssueSeverity,
  type ComplianceIssueStatus,
} from "@/app/lib/platform-compliance";

const SEVERITIES: ComplianceIssueSeverity[] = ["Low", "Medium", "High", "Critical"];
const STATUSES: ComplianceIssueStatus[] = ["Open", "In Progress", "Resolved", "Closed"];

export default function ComplianceIssuesPage() {
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [issues, setIssues] = useState<ComplianceIssue[]>([]);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({
    companyId: "",
    companyName: "",
    title: "",
    severity: "Medium" as ComplianceIssueSeverity,
    dueAt: "",
    owner: "",
    summary: "",
  });

  useEffect(() => {
    if (nestOn) {
      void Promise.all([nestComplianceState(), nestListCompanies()])
        .then(([state, rows]) => {
          setIssues(state.issues);
          setCompanies(rows.map((row) => ({ id: row.id, name: row.name })));
          if (rows[0]) {
            setForm((prev) => ({ ...prev, companyId: rows[0].id, companyName: rows[0].name }));
          }
        })
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to load issues",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    setIssues(readPlatformCompliance().issues);
  }, [nestOn, showToast]);

  const columns: DataTableColumn<ComplianceIssue>[] = [
    {
      key: "title",
      header: "Issue",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.title}</p>
          <p className="text-[11px] text-navy/55">
            {row.companyName} · {row.id}
          </p>
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      render: (row) => <StatusBadge status={row.severity} />,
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
      key: "actions",
      header: "Update",
      align: "right",
      render: (row) => (
        <SelectDropdown
          value={row.status}
          onChange={(event) => {
            const status = event.target.value as ComplianceIssueStatus;
            if (nestOn) {
              void nestSetIssueStatus(row.id, status)
                .then(() => nestComplianceState())
                .then((state) => setIssues(state.issues))
                .then(() =>
                  showToast({ type: "success", title: "Issue updated", message: row.id })
                )
                .catch((error) =>
                  showToast({
                    type: "error",
                    title: "Unable to update issue",
                    message: nestErrorMessage(error),
                  })
                );
              return;
            }
            setIssues(setComplianceIssueStatus(row.id, status).issues);
            showToast({ type: "success", title: "Issue updated", message: row.id });
          }}
          options={STATUSES.map((status) => ({ value: status, label: status }))}
        />
      ),
    },
  ];

  function onCreate(event: FormEvent) {
    event.preventDefault();
    if (nestOn) {
      void nestUpsertIssue({
        companyId: form.companyId,
        title: form.title,
        severity: form.severity,
        dueAt: form.dueAt || new Date().toISOString(),
        owner: form.owner,
        summary: form.summary,
      })
        .then(() => nestComplianceState())
        .then((state) => {
          setIssues(state.issues);
          setForm((prev) => ({
            ...prev,
            title: "",
            summary: "",
            dueAt: "",
            owner: "",
            severity: "Medium",
          }));
          showToast({
            type: "success",
            title: "Issue opened",
            message: "Tracked for platform follow-up.",
          });
        })
        .catch((error) =>
          showToast({
            type: "error",
            title: "Unable to open issue",
            message: nestErrorMessage(error),
          })
        );
      return;
    }
    const next = upsertComplianceIssue({
      companyId: form.companyName.trim().toUpperCase().replace(/\s+/g, "-") || "UNASSIGNED",
      companyName: form.companyName.trim() || "Unassigned company",
      title: form.title,
      severity: form.severity,
      status: "Open",
      dueAt: form.dueAt || new Date().toISOString(),
      owner: form.owner,
      summary: form.summary,
    });
    setIssues(next.issues);
    setForm({
      companyId: "",
      companyName: "",
      title: "",
      severity: "Medium",
      dueAt: "",
      owner: "",
      summary: "",
    });
    showToast({ type: "success", title: "Issue opened", message: "Tracked for platform follow-up." });
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Compliance Issues" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Compliance Issues"
            description="Record and track platform-level compliance findings for insurance companies."
          />

          <form onSubmit={onCreate} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            {nestOn ? (
              <SelectDropdown
                label="Company"
                value={form.companyId}
                onChange={(event) => {
                  const company = companies.find((row) => row.id === event.target.value);
                  setForm((prev) => ({
                    ...prev,
                    companyId: event.target.value,
                    companyName: company?.name ?? "",
                  }));
                }}
                options={
                  companies.length > 0
                    ? companies.map((row) => ({ value: row.id, label: row.name }))
                    : [{ value: "", label: "No companies yet" }]
                }
              />
            ) : (
              <TextInput
                label="Company"
                value={form.companyName}
                onChange={(event) => setForm((prev) => ({ ...prev, companyName: event.target.value }))}
                required
              />
            )}
            <TextInput
              label="Issue title"
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              required
            />
            <SelectDropdown
              label="Severity"
              value={form.severity}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  severity: event.target.value as ComplianceIssueSeverity,
                }))
              }
              options={SEVERITIES.map((severity) => ({ value: severity, label: severity }))}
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
            <TextInput
              label="Owner"
              value={form.owner}
              onChange={(event) => setForm((prev) => ({ ...prev, owner: event.target.value }))}
              required
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Summary"
                value={form.summary}
                onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
                rows={3}
                required
              />
            </div>
            <div>
              <Button type="submit">Open issue</Button>
            </div>
          </form>

          <DataTable
            data={issues}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No compliance issues"
            emptyDescription="Open issues appear here when findings need platform attention."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
