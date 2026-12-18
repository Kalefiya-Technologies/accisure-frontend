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
import { nestPlatformIntegrations } from "@/app/lib/platform-ops-api";
import {
  addPlatformIntegration,
  cycleIntegrationStatus,
  deletePlatformIntegration,
  readPlatformIntegrations,
  refreshIntegrationCheck,
  saveIntegrationNotes,
  type IntegrationCategory,
  type IntegrationStatus,
  type PlatformIntegration,
} from "@/app/lib/platform-integrations";

const CATEGORIES: IntegrationCategory[] = [
  "Payments",
  "Email",
  "SMS",
  "AI",
  "API",
  "Identity",
];

const STATUSES: IntegrationStatus[] = [
  "Operational",
  "Degraded",
  "Down",
  "Not configured",
];

export default function PlatformIntegrationsPage() {
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [rows, setRows] = useState<PlatformIntegration[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notes, setNotes] = useState("");
  const [form, setForm] = useState({
    name: "",
    category: "API" as IntegrationCategory,
    provider: "",
    status: "Not configured" as IntegrationStatus,
    endpoint: "",
    notes: "",
  });

  useEffect(() => {
    if (nestOn) {
      void nestPlatformIntegrations()
        .then((next) => {
          setRows(next);
          setSelectedId(next[0]?.id ?? "");
          setNotes(next[0]?.notes ?? "");
        })
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to load integrations",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    const next = readPlatformIntegrations();
    setRows(next);
    setSelectedId(next[0]?.id ?? "");
    setNotes(next[0]?.notes ?? "");
  }, [nestOn, showToast]);

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  useEffect(() => {
    if (selected) setNotes(selected.notes);
  }, [selected?.id, selected?.notes]);

  const columns: DataTableColumn<PlatformIntegration>[] = [
    {
      key: "name",
      header: "Service",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
          <p className="font-semibold text-navy">{row.name}</p>
          <p className="text-[11px] text-navy/55">
            {row.category} · {row.provider}
          </p>
        </button>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "checked",
      header: "Last checked",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {new Date(row.lastCheckedAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              if (nestOn) {
                void nestPlatformIntegrations()
                  .then((next) => {
                    setRows(next);
                    setSelectedId(row.id);
                    showToast({
                      type: "success",
                      title: "Check refreshed",
                      message: row.name,
                    });
                  })
                  .catch((error) => {
                    showToast({
                      type: "error",
                      title: "Unable to refresh",
                      message: nestErrorMessage(error),
                    });
                  });
                return;
              }
              const next = refreshIntegrationCheck(row.id);
              setRows(next);
              setSelectedId(row.id);
              showToast({
                type: "success",
                title: "Check refreshed",
                message: row.name,
              });
            }}
          >
            Refresh
          </Button>
          {!nestOn && (
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              const next = cycleIntegrationStatus(row.id);
              setRows(next);
              setSelectedId(row.id);
              showToast({
                type: "info",
                title: "Status updated",
                message: row.name,
              });
            }}
          >
            Cycle status
          </Button>
          )}
          {!nestOn && (
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              const next = deletePlatformIntegration(row.id);
              setRows(next);
              if (selectedId === row.id) {
                setSelectedId(next[0]?.id ?? "");
                setNotes(next[0]?.notes ?? "");
              }
              showToast({ type: "info", title: "Integration removed", message: row.name });
            }}
          >
            Remove
          </Button>
          )}
        </div>
      ),
    },
  ];

  function onCreate(event: FormEvent) {
    event.preventDefault();
    const next = addPlatformIntegration(form);
    setRows(next);
    setSelectedId(next[0]?.id ?? "");
    setNotes(next[0]?.notes ?? "");
    setForm({
      name: "",
      category: "API",
      provider: "",
      status: "Not configured",
      endpoint: "",
      notes: "",
    });
    showToast({
      type: "success",
      title: "Integration added",
      message: "Monitoring entry created.",
    });
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Integrations & Monitoring" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Integrations & System Monitoring"
            description="Monitor external services used by AcciSure: payment gateways, email, SMS, AI and partner APIs. This screen does not open insurer operational data."
          />

          {!nestOn && (
          <form onSubmit={onCreate} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            <TextInput
              label="Service name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              required
            />
            <TextInput
              label="Provider"
              value={form.provider}
              onChange={(event) => setForm((prev) => ({ ...prev, provider: event.target.value }))}
              required
            />
            <SelectDropdown
              label="Category"
              value={form.category}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  category: event.target.value as IntegrationCategory,
                }))
              }
              options={CATEGORIES.map((category) => ({ value: category, label: category }))}
            />
            <SelectDropdown
              label="Initial status"
              value={form.status}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  status: event.target.value as IntegrationStatus,
                }))
              }
              options={STATUSES.map((status) => ({ value: status, label: status }))}
            />
            <TextInput
              label="Endpoint"
              value={form.endpoint}
              onChange={(event) => setForm((prev) => ({ ...prev, endpoint: event.target.value }))}
              className="sm:col-span-2"
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Notes"
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                rows={2}
              />
            </div>
            <div>
              <Button type="submit">Add integration</Button>
            </div>
          </form>
          )}

          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No integrations configured"
            emptyDescription="Add a service to start monitoring availability."
          />

          {selected && (
            <section className={`${panel} space-y-3 p-5`}>
              <div>
                <h2 className="text-sm font-semibold text-navy">{selected.name}</h2>
                <p className="mt-1 text-xs text-navy/60">
                  Endpoint: {selected.endpoint || "Not configured"}
                </p>
              </div>
              <TextArea
                label="Operator notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={4}
                readOnly={nestOn}
              />
              {!nestOn && (
              <Button
                type="button"
                onClick={() => {
                  const next = saveIntegrationNotes(selected.id, notes);
                  setRows(next);
                  showToast({
                    type: "success",
                    title: "Notes saved",
                    message: selected.name,
                  });
                }}
              >
                Save notes
              </Button>
              )}
            </section>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
