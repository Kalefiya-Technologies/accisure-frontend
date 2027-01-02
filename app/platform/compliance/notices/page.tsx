"use client";

import { FormEvent, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { nestComplianceState, nestUpsertNotice } from "@/app/lib/platform-ops-api";
import {
  readPlatformCompliance,
  upsertComplianceNotice,
  type ComplianceNotice,
} from "@/app/lib/platform-compliance";

export default function ComplianceNoticesPage() {
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [notices, setNotices] = useState<ComplianceNotice[]>([]);
  const [form, setForm] = useState({
    title: "",
    audience: "",
    effectiveAt: "",
    body: "",
  });

  useEffect(() => {
    if (nestOn) {
      void nestComplianceState()
        .then((state) => setNotices(state.notices))
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to load notices",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    setNotices(readPlatformCompliance().notices);
  }, [nestOn, showToast]);

  const columns: DataTableColumn<ComplianceNotice>[] = [
    {
      key: "title",
      header: "Notice",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.title}</p>
          <p className="text-[11px] text-navy/55">{row.audience}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} showDot />,
    },
    {
      key: "effective",
      header: "Effective",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {new Date(row.effectiveAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Publish",
      align: "right",
      render: (row) => (
        <Button
          variant="outline"
          size="xs"
          disabled={row.status === "Published"}
          onClick={() => {
            if (nestOn) {
              void nestUpsertNotice({
                id: row.id,
                title: row.title,
                audience: row.audience,
                status: "Published",
                effectiveAt: row.effectiveAt,
                body: row.body,
                publish: true,
              })
                .then(() => nestComplianceState())
                .then((state) => setNotices(state.notices))
                .then(() =>
                  showToast({ type: "success", title: "Notice published", message: row.title })
                )
                .catch((error) =>
                  showToast({
                    type: "error",
                    title: "Unable to publish notice",
                    message: nestErrorMessage(error),
                  })
                );
              return;
            }
            setNotices(
              upsertComplianceNotice({
                id: row.id,
                title: row.title,
                audience: row.audience,
                status: "Published",
                effectiveAt: row.effectiveAt,
                body: row.body,
                publish: true,
              }).notices
            );
            showToast({ type: "success", title: "Notice published", message: row.title });
          }}
        >
          {row.status === "Published" ? "Published" : "Publish"}
        </Button>
      ),
    },
  ];

  function onCreate(event: FormEvent) {
    event.preventDefault();
    if (nestOn) {
      void nestUpsertNotice({
        title: form.title,
        audience: form.audience,
        status: "Draft",
        effectiveAt: form.effectiveAt || new Date().toISOString(),
        body: form.body,
        publish: false,
      })
        .then(() => nestComplianceState())
        .then((state) => {
          setNotices(state.notices);
          setForm({ title: "", audience: "", effectiveAt: "", body: "" });
          showToast({
            type: "success",
            title: "Draft notice created",
            message: "Publish when the directive is ready.",
          });
        })
        .catch((error) =>
          showToast({
            type: "error",
            title: "Unable to save notice",
            message: nestErrorMessage(error),
          })
        );
      return;
    }
    const next = upsertComplianceNotice({
      title: form.title,
      audience: form.audience,
      status: "Draft",
      effectiveAt: form.effectiveAt || new Date().toISOString(),
      body: form.body,
      publish: false,
    });
    setNotices(next.notices);
    setForm({
      title: "",
      audience: "",
      effectiveAt: "",
      body: "",
    });
    showToast({
      type: "success",
      title: "Draft notice created",
      message: "Publish when the directive is ready.",
    });
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Notices & Directives" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Regulatory Notices"
            description="Draft and publish platform regulatory notices and directives to insurance companies. This does not open company claims or policy records."
          />

          <form onSubmit={onCreate} className={`${panel} space-y-3 p-5`}>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Title"
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                required
              />
              <TextInput
                label="Audience"
                value={form.audience}
                onChange={(event) => setForm((prev) => ({ ...prev, audience: event.target.value }))}
                required
              />
              <TextInput
                label="Effective date"
                type="date"
                value={form.effectiveAt ? form.effectiveAt.slice(0, 10) : ""}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    effectiveAt: event.target.value
                      ? new Date(`${event.target.value}T00:00:00.000Z`).toISOString()
                      : "",
                  }))
                }
              />
            </div>
            <TextArea
              label="Directive body"
              value={form.body}
              onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
              rows={4}
              required
            />
            <Button type="submit">Save draft notice</Button>
          </form>

          <DataTable
            data={notices}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No notices yet"
            emptyDescription="Create a draft directive for insurance companies."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
